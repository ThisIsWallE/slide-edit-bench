import { validateTest } from "./checks/index.js";
import type { Presentation } from "./model.js";
import { extractPresentation } from "./python.js";
import type { TTestSuiteResult } from "./schema.js";
import { loadChecks, loadPrompt, type Task } from "./tasks.js";

export interface EvaluationResult extends TTestSuiteResult {
    taskId: string;
    difficulty: Task["difficulty"];
    submission: string;
    /** Deterministic checks only (no LLM judge). */
    deterministic: { total: number; passed: number };
}

export interface EvaluateOptions {
    /** Run `llm_judge` checks (needs GOOGLE_API_KEY and LibreOffice). Default: false. */
    judge?: boolean;
}

/**
 * Checks address slides by the OOXML slide id of the input deck. Some tools
 * rebuild a deck on save and assign new slide ids; in that case a slide is
 * matched by its position in the input deck instead.
 */
export function alignSlideIds(submission: Presentation, input: Presentation): Presentation {
    const present = new Set(submission.slides.map((s) => s.id));
    const slides = submission.slides.map((slide) => {
        const original = input.slides[slide.index];
        if (!original || present.has(original.id) || input.slides.some((s) => s.id === slide.id)) return slide;
        return { ...slide, id: original.id };
    });
    return { ...submission, slides, info: { ...submission.info, slideIds: slides.map((s) => s.id) } };
}

/**
 * Score a submitted .pptx for one task.
 *
 * The submission is extracted into the slide model and every check in the
 * task's `checks.ts` is run against it. LLM-judge checks are skipped unless
 * `judge` is enabled - except for tasks that have no deterministic checks.
 */
export async function evaluateSubmission(
    task: Task,
    submissionPath: string,
    options: EvaluateOptions = {},
): Promise<EvaluationResult> {
    const previous = process.env.ENABLE_LLM_JUDGE;
    process.env.ENABLE_LLM_JUDGE = options.judge ? "1" : "0";
    try {
        const [checks, prompt, extracted, initial] = await Promise.all([
            loadChecks(task),
            loadPrompt(task),
            extractPresentation(submissionPath),
            extractPresentation(task.inputPath),
        ]);
        const result = alignSlideIds(extracted, initial);
        const suite = await validateTest(result, checks, {
            presentationPath: submissionPath,
            initialPresentationPath: task.inputPath,
            initialPresentation: initial,
            taskPrompt: prompt,
            caseId: task.id,
            testDirectory: task.dir,
        });
        const deterministic = suite.results.filter((r) => !r.testName.startsWith("llm_judge"));
        return {
            taskId: task.id,
            difficulty: task.difficulty,
            submission: submissionPath,
            deterministic: {
                total: deterministic.length,
                passed: deterministic.filter((r) => r.status === "passed").length,
            },
            ...suite,
        };
    } finally {
        if (previous === undefined) delete process.env.ENABLE_LLM_JUDGE;
        else process.env.ENABLE_LLM_JUDGE = previous;
    }
}
