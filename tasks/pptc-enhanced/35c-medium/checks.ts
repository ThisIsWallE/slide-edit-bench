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
        criteria: "Verify that the middle box and icon are properly aligned, and the three text boxes at the bottom have been moved up closer to the heading with appropriate spacing"
    }
];
