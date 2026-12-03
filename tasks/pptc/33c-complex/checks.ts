import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 269,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 269,
        autoGenerate: true,
        criteria: "Verify that text and numbers in all 6 boxes are properly aligned both horizontally within each row and vertically between rows, with consistent spacing"
    }
];
