import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 281,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 281,
        autoGenerate: true,
        criteria: "Verify that text boxes below the four points are properly aligned horizontally at the same vertical position with consistent spacing"
    }
];
