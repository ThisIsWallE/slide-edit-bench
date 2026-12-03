import type { CheckSuite } from "../../../src/schema.js";

export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "There should be boxes including 3 small boxes in rightmost column",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        expected: 5, // Original count varies, but should have 3 small boxes on right
    },
    {
        name: "filtered_equality",
        description: "At least 3 boxes should have equal width (rightmost column)",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.w",
        minMatchCount: 3,
    },
    {
        name: "filtered_equality",
        description: "At least 3 boxes should have equal height (rightmost column)",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.h",
        minMatchCount: 3,
    },
    {
        name: "filtered_spacing",
        description: "At least 3 boxes should have equal vertical spacing (rightmost column)",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        direction: "vertical",
        minMatchCount: 3,
    },
    {
        name: "within_boundaries",
        description: "All shapes should respect 10px margin from slide edges",
        slideId: 257,
        minMargin: 10,
    },
    {
        name: "llm_judge",
        description: "LLM evaluation of box resizing and duplication",
        slideId: 257,
        autoGenerate: true,
        criteria: "Evaluate if the rightmost box has been resized to be horizontal (but still same width), and copied so there are three small boxes above each other in the rightmost column.",
        focusAreas: [
            "Rightmost box resized to horizontal orientation",
            "Box width maintained",
            "Box copied to create three boxes",
            "Three boxes arranged vertically in rightmost column",
            "Proper alignment and spacing",
            "Visual consistency maintained",
        ],
        expectedChanges: [
            "Rightmost box resized horizontally",
            "Three boxes created in right column",
            "Proper vertical alignment",
        ],
    },
];
