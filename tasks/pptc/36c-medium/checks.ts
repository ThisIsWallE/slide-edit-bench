import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 270,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 270,
        autoGenerate: true,
        criteria: "Verify that the blue box has been made bigger (higher) and the text inside has been resized accordingly to fit the larger box"
    }
];
