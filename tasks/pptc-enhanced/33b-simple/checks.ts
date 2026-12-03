import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 259,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 259,
        autoGenerate: true,
        criteria: "Verify that the three text boxes at the bottom (Google Slides, PowerPoint, Canva) are properly aligned horizontally at the same vertical position"
    }
];
