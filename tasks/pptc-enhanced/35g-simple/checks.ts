import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 277,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 277,
        autoGenerate: true,
        criteria: "Verify that the box on the right has been resized so that its bottom border matches the bottom border of the left box"
    }
];
