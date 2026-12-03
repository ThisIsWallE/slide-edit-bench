#!/usr/bin/env python3
"""
Render one slide of a .pptx to PNG (used by the LLM judge).

LibreOffice converts the deck to PDF once (cached next to the system temp
dir, keyed by file content), then PyMuPDF rasterises the requested page.

Usage:
    python extractor/render.py deck.pptx --slide-id 257 -o slide.png
    python extractor/render.py deck.pptx --index 0 -o slide.png
"""

from __future__ import annotations

import argparse
import hashlib
import os
import shutil
import subprocess
import sys
import tempfile

import pymupdf
from pptx import Presentation

CACHE_DIR = os.path.join(tempfile.gettempdir(), "slide-edit-bench-render")


def soffice_binary() -> str:
    for name in (os.environ.get("SOFFICE_PATH"), "soffice", "libreoffice",
                 "/Applications/LibreOffice.app/Contents/MacOS/soffice"):
        if name and (shutil.which(name) or os.path.exists(name)):
            return shutil.which(name) or name
    sys.exit("LibreOffice not found. Install it or set SOFFICE_PATH.")


def to_pdf(pptx_path: str) -> str:
    with open(pptx_path, "rb") as f:
        digest = hashlib.sha256(f.read()).hexdigest()[:16]
    out_dir = os.path.join(CACHE_DIR, digest)
    pdf_path = os.path.join(out_dir, "deck.pdf")
    if os.path.exists(pdf_path):
        return pdf_path
    os.makedirs(out_dir, exist_ok=True)
    work = os.path.join(out_dir, "deck.pptx")
    shutil.copyfile(pptx_path, work)
    # A private profile dir lets several renders run in parallel.
    profile = "file://" + os.path.join(out_dir, "lo-profile")
    subprocess.run(
        [soffice_binary(), f"-env:UserInstallation={profile}", "--headless",
         "--convert-to", "pdf", "--outdir", out_dir, work],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=180,
    )
    return pdf_path


def slide_index(pptx_path: str, slide_id: int) -> int:
    for index, slide in enumerate(Presentation(pptx_path).slides):
        if slide.slide_id == slide_id:
            return index
    sys.exit(f"Slide id {slide_id} not found in {pptx_path}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("pptx")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--slide-id", type=int)
    group.add_argument("--index", type=int)
    parser.add_argument("-o", "--output", required=True)
    parser.add_argument("--width", type=int, default=1280, help="output width in px")
    args = parser.parse_args()

    index = args.index if args.index is not None else slide_index(args.pptx, args.slide_id)
    with pymupdf.open(to_pdf(args.pptx)) as doc:
        page = doc[index]
        zoom = args.width / page.rect.width
        page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom)).save(args.output)


if __name__ == "__main__":
    main()
