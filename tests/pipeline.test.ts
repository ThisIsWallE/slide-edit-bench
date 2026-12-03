import { describe, expect, it } from "vitest";
import { validateTest } from "../src/checks/index.js";
import { alignSlideIds } from "../src/evaluate.js";
import { extractPresentation } from "../src/python.js";
import { getTask, listTasks, loadChecks } from "../src/tasks.js";

describe("tasks", () => {
    it("ships 243 tasks in two suites", async () => {
        const tasks = await listTasks();
        expect(tasks).toHaveLength(243);
        expect(new Set(tasks.map((t) => t.suite))).toEqual(new Set(["basic-shapes", "pptc-enhanced"]));
    });

    it("every check suite only references slides that exist in its input deck", async () => {
        for (const task of (await listTasks()).slice(0, 25)) {
            const [checks, model] = await Promise.all([loadChecks(task), extractPresentation(task.inputPath)]);
            const slideIds = new Set(model.slides.map((s) => s.id));
            for (const check of checks) {
                if ("slideId" in check && check.slideId !== undefined) expect(slideIds).toContain(check.slideId);
            }
        }
    }, 120_000);
});

describe("extractor", () => {
    it("reports geometry in px with OOXML ids", async () => {
        const task = await getTask("basic-shapes/4-simple");
        const model = await extractPresentation(task.inputPath);
        expect(model.info).toMatchObject({ slideWidth: 1280, slideHeight: 720 });
        const slide = model.slides[0];
        const columns = slide.shapes.filter(
            (s) => s.shapeType === "autoShape" && s.details.autoShapeType === "roundRect",
        );
        expect(columns).toHaveLength(3);
        for (const c of columns) {
            if (c.shapeType !== "autoShape") continue;
            expect(c.pos.bottomRight[0]).toBeCloseTo(c.pos.topLeft[0] + c.size.w, 0);
        }
    });
});

describe("scoring", () => {
    it("the unedited input fails the 'add a fourth column' task", async () => {
        const task = await getTask("basic-shapes/4-simple");
        const model = await extractPresentation(task.inputPath);
        const result = await validateTest(model, await loadChecks(task));
        const count = result.results.find((r) => r.testName.includes("count_shapes"));
        expect(count?.status).toBe("failed");
        expect(result.staticTestScore).toBeLessThan(100);
    });

    it("matches slides by position when a tool re-numbers them", () => {
        const input = { info: { slideCount: 1, slideWidth: 1, slideHeight: 1, slideIds: [257] }, slides: [{ id: 257, index: 0, shapes: [] }] };
        const renumbered = { ...input, slides: [{ id: 300, index: 0, shapes: [] }] };
        expect(alignSlideIds(renumbered, input).slides[0].id).toBe(257);
        expect(alignSlideIds(input, input).slides[0].id).toBe(257);
    });
});
