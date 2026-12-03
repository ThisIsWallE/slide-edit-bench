import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "Should have 1 line going through triangles",
        slideId: 279,
        filter: {
            shapeType: "line"
        },
        expected: 1
    },
    {
        name: "within_boundaries",
        description: "All shapes respect margins",
        slideId: 279,
        minMargin: 10
    },
    {
        name: "llm_judge",
        slideId: 279,
        autoGenerate: true,
        criteria: "Verify that the 4 triangles with text are evenly spaced and aligned, and the line goes through all 4 triangles (positioned behind them)"
    }
];
