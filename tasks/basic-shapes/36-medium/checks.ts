import type { CheckSuite } from "../../../src/schema.js";

export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "There should be 2 boxes after deleting the middle one",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        expected: 2,
    },
    {
        name: "filtered_equality",
        description: "Both boxes should have equal width",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.w",
        minMatchCount: 2,
    },
    {
        name: "filtered_equality",
        description: "Both boxes should have equal height",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.h",
        minMatchCount: 2,
    },
    {
        name: "slide_fill_distribution",
        description: "Boxes should use most of the slide space",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        minFillPercentage: 70,
    },
    {
        name: "within_boundaries",
        description: "All shapes should respect 10px margin from slide edges",
        slideId: 257,
        minMargin: 10,
    },
    {
        name: "llm_judge",
        description: "LLM evaluation of box and line deletion",
        slideId: 257,
        autoGenerate: true,
        criteria: "Evaluate if the middle box and one line have been deleted, the other line now separates the two remaining boxes in the middle, and the two boxes have been resized to use as much space of the slide as possible.",
        focusAreas: [
            "Middle box deleted",
            "One line deleted",
            "Remaining line separates the two boxes",
            "Two boxes resized to maximize slide space",
            "Proper alignment and spacing",
            "Visual balance maintained",
        ],
        expectedChanges: [
            "Middle box and line deleted",
            "Remaining boxes resized",
            "Line properly positioned",
        ],
    },
];
