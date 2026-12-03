import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 276,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 276,
        autoGenerate: true,
        criteria: "Verify that four pictures are aligned in one horizontal row above the text boxes, with consistent alignment and spacing. Pictures should be resized if necessary to maintain proper layout"
    }
];
