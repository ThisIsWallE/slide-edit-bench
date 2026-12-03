import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 257,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 257,
        autoGenerate: true,
        criteria: "Verify that the box on the bottom right is resized so that its bottom edge aligns with the bottom of the left box, and the text box inside is aligned with the text box above"
    }
];
