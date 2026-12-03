import type { CheckSuite } from "../../../src/schema.js";

export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "Shape count should remain the same",
        slideId: 266,
        filter: {
            autoShapeType: "roundRect",
        },
        expected: 3,
    },
    {
        name: "filtered_equality",
        description: "All boxes should have equal width",
        slideId: 266,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.w",
        minMatchCount: 3,
    },
    {
        name: "filtered_equality",
        description: "All boxes should have equal height",
        slideId: 266,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.h",
        minMatchCount: 3,
    },
    {
        name: "within_boundaries",
        description: "All shapes should respect 10px margin from slide edges",
        slideId: 266,
        minMargin: 10,
    },
    {
        name: "llm_judge",
        description: "LLM evaluation of box border extension",
        slideId: 266,
        autoGenerate: true,
        criteria: "Evaluate if the left border of the boxes has been extended closer to the circles, shortening the space to match the space currently between each circle.",
        focusAreas: [
            "Left border of boxes extended closer to circles",
            "Space between boxes and circles matches space between circles",
            "Proper alignment maintained",
            "Visual consistency",
        ],
        expectedChanges: [
            "Box borders extended",
            "Spacing adjusted to match circle spacing",
        ],
    },
];
