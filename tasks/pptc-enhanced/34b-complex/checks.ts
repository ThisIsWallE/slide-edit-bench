import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "Should have 4 lines (added one)",
        slideId: 267,
        filter: {
            shapeType: "line"
        },
        expected: 4
    },
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 267,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 267,
        autoGenerate: true,
        criteria: "Verify that a fourth point (line and text box) has been added, and all 4 points are evenly distributed and aligned horizontally with consistent spacing. Check that elements are resized if necessary to maintain balance"
    }
];
