/**
 * The slide model produced by `extractor/extract.py`.
 *
 * All geometry is in pixels at 96 dpi (1 px = 9525 EMU) with the origin in the
 * top-left corner of the slide. Checks address shapes by their OOXML ids
 * (`cNvPr id`) and slides by their OOXML slide ids, so ids stay stable across
 * any tool that edits a deck in place.
 */

export type Point = [number, number];

export interface Geometry {
    pos: { topLeft: Point; bottomRight: Point; center: Point };
    size: { w: number; h: number };
}

export interface TextInfo {
    rawText?: string;
    /** Light HTML-like markup, e.g. `<p align="right" size="23.0"><span bold="true">Hi</span></p>` */
    markup: string;
    fontSize?: number;
    fontInfo: { wordWrap: boolean; color?: string };
}

export interface ShapeStyle {
    fill?: { type: "SOLID" | "NONE"; color?: string | null };
    border?: { width: number; color?: string };
    rotation?: number;
}

interface ShapeBase {
    id: number;
    name: string;
    zIndex: number;
}

export interface AutoShape extends ShapeBase, Geometry {
    shapeType: "autoShape";
    /** OOXML preset geometry (`roundRect`, `ellipse`, ...). Freeforms report `rect`. */
    details: { autoShapeType: string; cornerRadius?: number; customGeometry?: boolean };
    text?: TextInfo;
    style?: ShapeStyle;
}

export interface TextBox extends ShapeBase, Geometry, TextInfo {
    shapeType: "textbox";
    style?: ShapeStyle;
}

export interface ImageShape extends ShapeBase, Geometry {
    shapeType: "image";
    style?: ShapeStyle;
}

export interface LineShape extends ShapeBase {
    shapeType: "line";
    startPos: Point;
    endPos: Point;
    style: { width: number; color?: string };
}

export interface GroupShape extends ShapeBase, Geometry {
    shapeType: "group";
    /** ids (as strings) of the direct children; children are listed separately in `slide.shapes`. */
    items: string[];
}

export interface TableShape extends ShapeBase, Geometry {
    shapeType: "table";
    rows: number;
    columns: number;
    cells: { text: string; rowIndex: number; colIndex: number }[];
    firstRow: boolean;
    firstCol: boolean;
    horzBanding: boolean;
    vertBanding: boolean;
}

export interface PlaceholderShape extends ShapeBase {
    shapeType: "placeholder";
    placeholderType: string;
    /** The concrete shape the placeholder renders as. */
    shape: (TextBox | ImageShape | TableShape) & Partial<TextInfo>;
}

export type Shape =
    | AutoShape
    | TextBox
    | ImageShape
    | LineShape
    | GroupShape
    | TableShape
    | PlaceholderShape;

export interface Slide {
    id: number;
    index: number;
    shapes: Shape[];
    background?: { type: "SOLID"; color: string };
    notes?: { text: string };
}

export interface Presentation {
    info: { slideCount: number; slideWidth: number; slideHeight: number; slideIds: number[] };
    slides: Slide[];
}
