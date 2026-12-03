import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "There should be lines present on the slide",
        slideId: 275,
        filter: {
            shapeType: "line"
        },
        expected: 23
    },
    {
        name: "llm_judge",
        description: "LLM evaluation of yellow lines added to 4 points",
        slideId: 275,
        autoGenerate: true,
        criteria: "Evaluate if 4 short vertical yellow lines have been added to all 4 points, matching the style of the existing yellow line. Each line should be vertical, have the same yellow color (#FFD525), same width (approximately 2.65px), same dash style (solid), and similar length (approximately 173px). The lines should be positioned at the 4 points where they were requested to be added.",
        focusAreas: [
            "Exactly 4 short vertical yellow lines exist (in addition to any existing lines)",
            "All lines match the existing yellow line style (color #FFD525, width ~2.65px, solid dash style)",
            "All lines are vertical (startPos X coordinate equals endPos X coordinate)",
            "All 4 lines have equal length (approximately 173px, matching the original line)",
            "Lines are positioned at the 4 points as requested",
            "Visual consistency with the existing line style"
        ],
        expectedChanges: [
            "4 short vertical yellow lines added to 4 points",
            "Lines match the existing yellow line style (color, width, dash style)",
            "All lines are vertical and have equal length",
            "Lines are properly positioned at the requested points"
        ]
    }
];
