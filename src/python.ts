import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import * as path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import type { Presentation } from "./model.js";

const run = promisify(execFile);

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const EXTRACTOR_DIR = path.join(REPO_ROOT, "extractor");

/** Prefer the repo-local virtualenv, then $PYTHON, then python3 on PATH. */
function python(): string {
    const venv = path.join(REPO_ROOT, ".venv", "bin", "python");
    if (existsSync(venv)) return venv;
    return process.env.PYTHON ?? "python3";
}

/** Extract a .pptx into the slide model (see src/model.ts). */
export async function extractPresentation(pptxPath: string): Promise<Presentation> {
    const { stdout } = await run(python(), [path.join(EXTRACTOR_DIR, "extract.py"), pptxPath], {
        maxBuffer: 256 * 1024 * 1024,
    });
    return JSON.parse(stdout) as Presentation;
}

/** Render one slide (by OOXML slide id) to a PNG buffer. Requires LibreOffice. */
export async function renderSlide(pptxPath: string, slideId: number, outPng: string): Promise<void> {
    await run(
        python(),
        [path.join(EXTRACTOR_DIR, "render.py"), pptxPath, "--slide-id", String(slideId), "-o", outPng],
        { timeout: 240_000 },
    );
}
