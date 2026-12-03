import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "within_boundaries",
        description: "All shapes respect margins including bottom",
        slideId: 265,
        minMargin: 20
    },
    {
        name: "llm_judge",
        slideId: 265,
        autoGenerate: true,
        criteria: "Verify that the three boxes at the bottom have been moved up to fit on the slide with enough spacing to the bottom and heading. Check that spacing inside boxes is reduced or boxes are resized as necessary to maintain proper fit"
    }
];
