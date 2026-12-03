import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 268,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 268,
        autoGenerate: true,
        criteria: "Verify that point headings are positioned closer to the text below them (reduced vertical spacing), and all 3 points are aligned in one horizontal row with consistent spacing"
    }
];
