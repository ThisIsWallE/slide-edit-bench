import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { renderSlide } from "../../python.js";

export interface SlideSnapshot {
    slideId: number;
    pngBytes: Buffer;
}

/**
 * Renders slides to PNG (LibreOffice + PyMuPDF, see extractor/render.py)
 * and caches them for the lifetime of the process.
 */
export class SnapshotService {
    private cache = new Map<string, SlideSnapshot>();
    private workDir: Promise<string> = mkdtemp(path.join(tmpdir(), "seb-snapshots-"));

    async getSlideSnapshot(presentationPath: string, slideId: number): Promise<SlideSnapshot> {
        const key = `${presentationPath}:${slideId}`;
        const cached = this.cache.get(key);
        if (cached) return cached;

        const out = path.join(await this.workDir, `${this.cache.size}-${slideId}.png`);
        await renderSlide(presentationPath, slideId, out);
        const snapshot = { slideId, pngBytes: await readFile(out) };
        this.cache.set(key, snapshot);
        return snapshot;
    }

    clearCache(): void {
        this.cache.clear();
    }
}
