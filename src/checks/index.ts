import type { Presentation } from "../model.js";
import {
    CheckSuite,
    TTestResult,
    TTestSuiteResult,
} from "../schema.js";

// Import test validators
import { validateBarPercentageTest } from "./bar-percentage.js";
import { validateBoundaryTest } from "./boundary.js";
import { validateCountShapesTest } from "./count-shapes.js";
import { validateCountSlidesTest } from "./count-slides.js";
import { validateEqualityTest } from "./equality.js";
import { validateFilteredEqualityTest } from "./filtered-equality.js";
import { validateFilteredSpacingTest } from "./filtered-spacing.js";
import { validateLineValidationTest } from "./line-validation.js";
import { validateIncludesTest } from "./includes.js";
import { validateLlmJudgeTest } from "./llm-judge-check.js";
import { validateNumericalValueTest } from "./numerical-value.js";
import { validateSlideFillDistributionTest } from "./slide-fill-distribution.js";
import { validateSpacingTest } from "./spacing.js";
import { validateValueTest } from "./value.js";

export const validateTest = async (
    presentation: Presentation,
    tests: CheckSuite,
    context?: {
        presentationPath?: string;
        initialPresentationPath?: string;
        taskPrompt?: string;
        caseId?: string;
        testDirectory?: string;
        initialPresentation?: Presentation;
    }
): Promise<TTestSuiteResult> => {
    const results: TTestResult[] = [];

    // LLM judge can be expensive / require external services. When disabled, we still
    // run it for test cases that have no non-LLM assertions (otherwise those cases
    // would produce no meaningful signal).
    const llmJudgeEnabled =
        process.env.ENABLE_LLM_JUDGE === "1" ||
        process.env.ENABLE_LLM_JUDGE === "true";
    const hasNonLlmTests = tests.some((t) => t.name !== "llm_judge");
    const shouldRunLlmJudge = llmJudgeEnabled || !hasNonLlmTests;

    // Skipped judge checks are left out entirely, so they never count as passed.
    const activeTests = shouldRunLlmJudge ? tests : tests.filter((t) => t.name !== "llm_judge");

    for (const test of activeTests) {
        const startTime = Date.now();

        try {
            let result: TTestResult;

            switch (test.name) {
                case "equals":
                case "not equals":
                    result = validateValueTest(presentation, test, startTime);
                    break;

                case "greater_than":
                case "less_than":
                case "greater_than_or_equal":
                case "less_than_or_equal":
                    result = validateNumericalValueTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "all_are_equal":
                case "some_are_equal":
                case "none_are_equal":
                case "some_are_unequal":
                    result = validateEqualityTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "includes":
                case "not_includes":
                    result = validateIncludesTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "count_slides":
                    result = validateCountSlidesTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "count_shapes":
                    result = validateCountShapesTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "llm_judge":
                    if (!shouldRunLlmJudge) {
                        result = {
                            testName: `llm_judge - Slide ${(test as any).slideId}`,
                            status: "passed",
                            message:
                                "LLM judge skipped (disabled via ENABLE_LLM_JUDGE).",
                            executionTime: Date.now() - startTime,
                        };
                    } else {
                        result = await validateLlmJudgeTest(
                            presentation,
                            test,
                            startTime,
                            context,
                        );
                    }
                    break;

                case "within_boundaries":
                    result = validateBoundaryTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "equal_spacing":
                    result = validateSpacingTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "slide_fill_distribution":
                    result = validateSlideFillDistributionTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "filtered_equality":
                    result = validateFilteredEqualityTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "filtered_spacing":
                    result = validateFilteredSpacingTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "line_validation":
                    result = validateLineValidationTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                case "bar_percentage":
                    result = validateBarPercentageTest(
                        presentation,
                        test,
                        startTime,
                    );
                    break;

                default:
                    result = {
                        testName: `unknown test`,
                        status: "failed",
                        message: `Unknown test type: ${(test as any).name}`,
                        executionTime: Date.now() - startTime,
                    };
            }

            results.push(result);
        } catch (error) {
            results.push({
                testName: `${test.name}`,
                status: "failed",
                message: error instanceof Error ? error.message : String(error),
                executionTime: Date.now() - startTime,
            });
        }
    }

    const passed = results.filter((r) => r.status === "passed").length;

    // Calculate weighted score
    // Separate static tests from LLM judge tests
    const llmJudgeTests = activeTests.filter((t) => t.name === "llm_judge");
    const staticTestCount = activeTests.length - llmJudgeTests.length;

    // Get LLM judge results and their scores
    const llmJudgeResults = results.filter((r) =>
        r.testName.startsWith("llm_judge"),
    );

    // Calculate static test score (% passed)
    const staticTestResults = results.filter(
        (r) => !r.testName.startsWith("llm_judge"),
    );
    const staticTestsPassed = staticTestResults.filter(
        (r) => r.status === "passed",
    ).length;
    const staticTestScore =
        staticTestCount > 0 ? (staticTestsPassed / staticTestCount) * 100 : 100;

    // Calculate LLM judge score (average of actual scores, not pass/fail)
    let llmJudgeScore: number | undefined;
    let llmJudgeWeight: number | undefined;

    if (llmJudgeResults.length > 0 && llmJudgeTests.length > 0) {
        // Get the weight from the first LLM judge test (they should all have the same weight)
        llmJudgeWeight = (llmJudgeTests[0] as any).weight ?? 0.5;

        // Extract actual scores from LLM judge results
        const llmScores = llmJudgeResults
            .map((r) => (typeof r.actual === "number" ? r.actual : null))
            .filter((s): s is number => s !== null);

        if (llmScores.length > 0) {
            llmJudgeScore =
                llmScores.reduce((a, b) => a + b, 0) / llmScores.length;
        }
    }

    // Calculate weighted overall score
    let weightedScore: number;
    if (llmJudgeScore !== undefined && llmJudgeWeight !== undefined) {
        // Weighted combination: static * (1 - weight) + llm * weight
        weightedScore =
            staticTestScore * (1 - llmJudgeWeight) +
            llmJudgeScore * llmJudgeWeight;
    } else {
        // No LLM judge tests, use static score only
        weightedScore = staticTestScore;
    }

    return {
        totalTests: results.length,
        passed,
        failed: results.length - passed,
        results,
        weightedScore,
        staticTestScore,
        llmJudgeScore,
        llmJudgeWeight,
    };
};

