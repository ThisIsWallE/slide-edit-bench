import type { CheckSuite } from "../../../src/schema.js";

export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "There should be fewer boxes after combining two into one",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        expected: 5, // Depends on starting count, but 2 merged into 1
    },
    {
        name: "filtered_equality",
        description: "At least 3 boxes should have equal width",
        slideId: 257,
        filter: {
            autoShapeType: "roundRect",
        },
        key: "size.w",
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
        description: "LLM evaluation of box combination",
        slideId: 257,
        autoGenerate: true,
        criteria: "Evaluate if the two lower boxes have been combined into one larger box and the text has been added together.",
        focusAreas: [
            "Two lower boxes combined into one",
            "Combined box is larger",
            "Text from both boxes added together",
            "Proper text formatting and organization",
            "Visual balance maintained",
        ],
        expectedChanges: [
            "Two boxes combined",
            "Text merged",
            "Larger box created",
        ],
    },
];
