#!/usr/bin/env python3
"""
Extract a .pptx file into the SlideEditBench slide model (JSON).

The slide model is a small, tool-agnostic description of every slide:
shape ids, types, geometry in pixels (1 px = 9525 EMU, i.e. 96 dpi),
text, and a handful of style properties. Deterministic checks and the
LLM judge both read this JSON, so any agent that can write a .pptx can
be evaluated - no matter how it edits the file.

Usage:
    python extractor/extract.py deck.pptx            # prints JSON to stdout
    python extractor/extract.py deck.pptx -o out.json
"""

from __future__ import annotations

import argparse
import json
import sys
from html import escape
from typing import Any, Optional

from lxml import etree
from pptx import Presentation
from pptx.enum.shapes import MSO_SHAPE_TYPE
from pptx.util import Emu

EMU_PER_PX = 9525
NS = {
    "a": "http://schemas.openxmlformats.org/drawingml/2006/main",
    "p": "http://schemas.openxmlformats.org/presentationml/2006/main",
}


def px(emu: Optional[int]) -> float:
    return round((emu or 0) / EMU_PER_PX, 1)


def geometry(left: int, top: int, width: int, height: int) -> dict[str, Any]:
    x, y, w, h = px(left), px(top), px(width), px(height)
    return {
        "pos": {
            "topLeft": [x, y],
            "bottomRight": [round(x + w, 1), round(y + h, 1)],
            "center": [round(x + w / 2, 1), round(y + h / 2, 1)],
        },
        "size": {"w": w, "h": h},
    }


# --------------------------------------------------------------------------- #
# Colors and styles
# --------------------------------------------------------------------------- #


_THEME: dict[str, str] = {}
_SCHEME_ALIASES = {"bg1": "lt1", "tx1": "dk1", "bg2": "lt2", "tx2": "dk2"}


def load_theme(slide) -> None:
    """Cache the slide master's theme colors so schemeClr fills resolve to hex."""
    from pptx.opc.constants import RELATIONSHIP_TYPE as RT

    _THEME.clear()
    try:
        theme = slide.slide_layout.slide_master.part.part_related_by(RT.THEME)
        root = etree.fromstring(theme.blob)
    except Exception:
        return
    scheme = root.find(".//a:clrScheme", NS)
    if scheme is None:
        return
    for entry in scheme:
        name = etree.QName(entry).localname
        srgb = entry.find("a:srgbClr", NS)
        sys_clr = entry.find("a:sysClr", NS)
        if srgb is not None:
            _THEME[name] = "#" + srgb.get("val").upper()
        elif sys_clr is not None and sys_clr.get("lastClr"):
            _THEME[name] = "#" + sys_clr.get("lastClr").upper()


def _srgb(el) -> Optional[str]:
    """Return '#RRGGBB' for the first srgbClr / schemeClr under `el`, if any."""
    if el is None:
        return None
    clr = el.find(".//a:srgbClr", NS)
    if clr is not None and clr.get("val"):
        return "#" + clr.get("val").upper()
    scheme = el.find(".//a:schemeClr", NS)
    if scheme is not None:
        name = scheme.get("val")
        return _THEME.get(_SCHEME_ALIASES.get(name, name))
    return None


def shape_style(sp) -> dict[str, Any]:
    style: dict[str, Any] = {}
    sppr = sp._element.find(".//p:spPr", NS)
    if sppr is None:
        sppr = sp._element.find("p:spPr", NS)
    if sppr is not None:
        solid = sppr.find("a:solidFill", NS)
        if solid is not None:
            style["fill"] = {"type": "SOLID", "color": _srgb(solid)}
        elif sppr.find("a:noFill", NS) is not None:
            style["fill"] = {"type": "NONE"}
        elif sppr.find("a:gradFill", NS) is None and sppr.find("a:blipFill", NS) is None:
            ref = sp._element.find("p:style/a:fillRef", NS)
            if ref is not None and ref.get("idx", "0") != "0" and _srgb(ref):
                style["fill"] = {"type": "SOLID", "color": _srgb(ref)}
        ln = sppr.find("a:ln", NS)
        if ln is not None:
            border: dict[str, Any] = {}
            if ln.find("a:noFill", NS) is not None:
                border["width"] = 0.0
            else:
                border["width"] = round(int(ln.get("w", "0")) / 12700, 2)  # EMU -> pt
                color = _srgb(ln.find("a:solidFill", NS))
                if color:
                    border["color"] = color
            style["border"] = border
    style["rotation"] = round(getattr(sp, "rotation", 0.0) or 0.0, 1)
    return style


# --------------------------------------------------------------------------- #
# Text
# --------------------------------------------------------------------------- #


def text_info(sp) -> Optional[dict[str, Any]]:
    """Plain text, a light HTML-like markup and font info for a text frame."""
    if not getattr(sp, "has_text_frame", False) or not sp.has_text_frame:
        return None
    tf = sp.text_frame
    raw = tf.text
    lines: list[str] = []
    sizes: list[float] = []
    colors: list[str] = []
    for para in tf.paragraphs:
        attrs = []
        if para.alignment is not None:
            align = str(para.alignment).split(".")[-1].split(" ")[0].lower()
            align = {"centre": "center", "justify": "justify"}.get(align, align)
            attrs.append(f'align="{align}"')
        para_size = None
        spans = []
        for run in para.runs:
            span_attrs = []
            if run.font.bold:
                span_attrs.append('bold="true"')
            if run.font.italic:
                span_attrs.append('italic="true"')
            if run.font.underline:
                span_attrs.append('underline="true"')
            if run.font.size is not None:
                size = round(run.font.size.pt, 1)
                sizes.append(size)
                para_size = para_size or size
            try:
                if run.font.color and run.font.color.type is not None and run.font.color.rgb is not None:
                    color = "#" + str(run.font.color.rgb).upper()
                    colors.append(color)
                    span_attrs.append(f'color="{color}"')
            except AttributeError:
                pass  # theme colors without an explicit rgb value
            prefix = "<span" + ("" if not span_attrs else " " + " ".join(span_attrs)) + ">"
            spans.append(prefix + escape(run.text) + "</span>")
        if para_size is not None:
            attrs.append(f'size="{para_size}"')
        if spans:
            lines.append("<p" + ("" if not attrs else " " + " ".join(attrs)) + ">" + "".join(spans) + "</p>")
        else:
            lines.append("<br/>")
    info: dict[str, Any] = {
        "rawText": raw,
        "markup": "\n".join(lines),
        "fontInfo": {"wordWrap": bool(tf.word_wrap)},
    }
    if sizes:
        info["fontSize"] = sizes[0]
    if colors:
        info["fontInfo"]["color"] = colors[0]
    return info


# --------------------------------------------------------------------------- #
# Shapes
# --------------------------------------------------------------------------- #


def auto_shape_details(sp) -> dict[str, Any]:
    geom = sp._element.find(".//a:prstGeom", NS)
    if geom is None:
        # Freeform (custGeom): report its bounding rectangle.
        return {"autoShapeType": "rect", "customGeometry": True}
    prst = geom.get("prst")
    details: dict[str, Any] = {"autoShapeType": prst}
    if prst == "roundRect":
        # Corner radius as % of the shorter side's half (OOXML adj, default 16667)
        adj = 16667
        gd = geom.find("a:avLst/a:gd", NS)
        if gd is not None and gd.get("fmla", "").startswith("val "):
            adj = int(gd.get("fmla").split()[1])
        details["cornerRadius"] = round(adj / 500, 1)
    return details


def line_endpoints(sp, t: Transform) -> dict[str, Any]:
    import math

    left, top, width, height = box(sp, t)
    x1, y1, x2, y2 = left, top, left + width, top + height
    xfrm = sp._element.find(".//a:xfrm", NS)
    if xfrm is not None and xfrm.get("flipH") == "1":
        x1, x2 = x2, x1
    if xfrm is not None and xfrm.get("flipV") == "1":
        y1, y2 = y2, y1
    rotation = int(xfrm.get("rot", "0")) / 60000 if xfrm is not None else 0
    if rotation:
        cx, cy = left + width / 2, top + height / 2
        a = math.radians(rotation)

        def rot(x: float, y: float) -> tuple[float, float]:
            dx, dy = x - cx, y - cy
            return cx + dx * math.cos(a) - dy * math.sin(a), cy + dx * math.sin(a) + dy * math.cos(a)

        (x1, y1), (x2, y2) = rot(x1, y1), rot(x2, y2)
    x1, y1, x2, y2 = (px(round(v)) for v in (x1, y1, x2, y2))
    style: dict[str, Any] = {"width": 0.0}
    ln = sp._element.find(".//a:ln", NS)
    if ln is not None:
        style["width"] = round(int(ln.get("w", "0")) / 12700, 2)
        color = _srgb(ln.find("a:solidFill", NS))
        if color:
            style["color"] = color
    return {"startPos": [x1, y1], "endPos": [x2, y2], "style": style}


def table_info(sp) -> dict[str, Any]:
    table = sp.table
    cells = []
    for r, row in enumerate(table.rows):
        for c, cell in enumerate(row.cells):
            cells.append({"text": cell.text, "rowIndex": r, "colIndex": c})
    return {
        "rows": len(table.rows),
        "columns": len(table.columns),
        "cells": cells,
        "firstRow": bool(table.first_row),
        "firstCol": bool(table.first_col),
        "horzBanding": bool(table.horz_banding),
        "vertBanding": bool(table.vert_banding),
    }


Transform = tuple[float, float, float, float]  # (offset_x, offset_y, scale_x, scale_y) in EMU space
IDENTITY: Transform = (0.0, 0.0, 1.0, 1.0)


def child_transform(group, parent: Transform) -> Transform:
    """Map a group's child coordinate space (chOff/chExt) into slide space."""
    xfrm = group._element.find("p:grpSpPr/a:xfrm", NS)
    if xfrm is None:
        return parent
    off, ext = xfrm.find("a:off", NS), xfrm.find("a:ext", NS)
    ch_off, ch_ext = xfrm.find("a:chOff", NS), xfrm.find("a:chExt", NS)
    if None in (off, ext, ch_off, ch_ext):
        return parent
    sx = int(ext.get("cx")) / max(int(ch_ext.get("cx")), 1)
    sy = int(ext.get("cy")) / max(int(ch_ext.get("cy")), 1)
    ox = int(off.get("x")) - int(ch_off.get("x")) * sx
    oy = int(off.get("y")) - int(ch_off.get("y")) * sy
    px0, py0, psx, psy = parent
    return (px0 + ox * psx, py0 + oy * psy, sx * psx, sy * psy)


def box(sp, t: Transform) -> tuple[float, float, float, float]:
    """Return (left, top, width, height) of `sp` in slide EMU."""
    ox, oy, sx, sy = t
    return (ox + (sp.left or 0) * sx, oy + (sp.top or 0) * sy, (sp.width or 0) * sx, (sp.height or 0) * sy)


def base(sp, z: int) -> dict[str, Any]:
    return {"id": sp.shape_id, "name": sp.name, "zIndex": z}


LINE_GEOMETRIES = {"line", "straightConnector1"}


def is_line(sp) -> bool:
    if sp.shape_type == MSO_SHAPE_TYPE.LINE or sp._element.tag.endswith("}cxnSp"):
        return True
    geom = sp._element.find("p:spPr/a:prstGeom", NS)
    return geom is not None and geom.get("prst") in LINE_GEOMETRIES


def shape_to_model(sp, z: int, t: Transform = IDENTITY) -> dict[str, Any]:
    out = base(sp, z)
    left, top, width, height = box(sp, t)

    if sp.is_placeholder:
        # Placeholders wrap the concrete shape they render as.
        inner = dict(base(sp, z))
        inner.update(geometry(left, top, width, height))
        if sp.shape_type == MSO_SHAPE_TYPE.PICTURE or sp._element.tag.endswith("}pic"):
            inner["shapeType"] = "image"
        elif getattr(sp, "has_table", False) and sp.has_table:
            inner["shapeType"] = "table"
            inner.update(table_info(sp))
        else:
            inner["shapeType"] = "textbox"
            info = text_info(sp)
            if info:
                inner.update(info)
        style = shape_style(sp)
        if style:
            inner["style"] = style
        ph_type = str(sp.placeholder_format.type).split(".")[-1].split(" ")[0]
        out.update({"shapeType": "placeholder", "placeholderType": ph_type, "shape": inner})
        return out

    if is_line(sp):
        out["shapeType"] = "line"
        out.update(line_endpoints(sp, t))
        return out

    out.update(geometry(left, top, width, height))
    st = sp.shape_type

    if st == MSO_SHAPE_TYPE.GROUP:
        out["shapeType"] = "group"
        out["items"] = [str(child.shape_id) for child in sp.shapes]
        return out

    if st == MSO_SHAPE_TYPE.PICTURE:
        out["shapeType"] = "image"
        try:
            out["source"] = {"ext": sp.image.ext}
        except Exception:
            pass  # linked or missing image data
        out["style"] = shape_style(sp)
        return out

    if getattr(sp, "has_table", False) and sp.has_table:
        out["shapeType"] = "table"
        out.update(table_info(sp))
        return out

    if st == MSO_SHAPE_TYPE.TEXT_BOX:
        out["shapeType"] = "textbox"
        info = text_info(sp) or {"rawText": "", "markup": ""}
        out.update(info)
        out["style"] = shape_style(sp)
        return out

    if st in (MSO_SHAPE_TYPE.AUTO_SHAPE, MSO_SHAPE_TYPE.FREEFORM) or sp._element.tag.endswith("}sp"):
        out["shapeType"] = "autoShape"
        out["details"] = auto_shape_details(sp)
        info = text_info(sp)
        if info:
            if not info["rawText"]:
                info.pop("rawText")
            out["text"] = info
        out["style"] = shape_style(sp)
        return out

    out["shapeType"] = str(st).split(".")[-1].split(" ")[0].lower() if st else "unknown"
    return out


def flatten(shapes, t: Transform = IDENTITY) -> list[dict[str, Any]]:
    """Top-level shapes plus every group member (in slide coordinates).

    Groups keep an `items` list of their direct children's ids; the children
    themselves are listed right after the group so checks can address them.
    """
    out: list[dict[str, Any]] = []
    for z, sp in enumerate(shapes):
        out.append(shape_to_model(sp, z, t))
        if sp.shape_type == MSO_SHAPE_TYPE.GROUP:
            out.extend(flatten(sp.shapes, child_transform(sp, t)))
    return out


def slide_background(slide) -> Optional[dict[str, Any]]:
    bg = slide._element.find("p:cSld/p:bg", NS)
    color = _srgb(bg)
    return {"type": "SOLID", "color": color} if color else None


def extract(path: str) -> dict[str, Any]:
    prs = Presentation(path)
    slides = []
    for index, slide in enumerate(prs.slides):
        load_theme(slide)
        entry: dict[str, Any] = {
            "id": slide.slide_id,
            "index": index,
            "shapes": flatten(slide.shapes),
        }
        bg = slide_background(slide)
        if bg:
            entry["background"] = bg
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame is not None:
            notes = slide.notes_slide.notes_text_frame.text
            if notes:
                entry["notes"] = {"text": notes}
        slides.append(entry)
    return {
        "info": {
            "slideCount": len(slides),
            "slideWidth": px(prs.slide_width),
            "slideHeight": px(prs.slide_height),
            "slideIds": [s["id"] for s in slides],
        },
        "slides": slides,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pptx")
    parser.add_argument("-o", "--output")
    args = parser.parse_args()
    model = extract(args.pptx)
    text = json.dumps(model, indent=2, ensure_ascii=False)
    if args.output:
        with open(args.output, "w", encoding="utf-8") as f:
            f.write(text)
    else:
        sys.stdout.write(text)


if __name__ == "__main__":
    main()
