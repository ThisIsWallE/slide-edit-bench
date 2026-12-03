import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 280,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 280,
        autoGenerate: true,
        criteria: "Verify that SWOT text boxes are properly aligned with headings aligned horizontally and text boxes aligned horizontally in their respective rows"
    }
];
