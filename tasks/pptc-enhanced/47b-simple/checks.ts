import type { CheckSuite } from "../../../src/schema.js";

// Checks referencing shape ids that do not exist in input.pptx were removed
// (they came from an older version of this deck and could never pass).
export const checks: CheckSuite = [
    {
        name: "count_shapes",
        description: "There should be exactly 4 yellow bullet shapes (fill color #F8E175)",
        slideId: 261,
        filter: {
            fillColor: "#F8E175"
        },
        expected: 4
    },
    {
        name: "count_shapes",
        description: "There should be exactly 4 agenda textboxes (Write an agenda here.)",
        slideId: 261,
        filter: {
            rawTextContains: "Write an agenda here."
        },
        expected: 4
    },
    {
        name: "llm_judge",
        description: "LLM evaluation of agenda bullets alignment",
        slideId: 261,
        autoGenerate: true,
        criteria: "Evaluate if all agenda bullets (yellow shapes with fill color #F8E175) are properly aligned. The bullets should be vertically aligned at the same X coordinate (forming a vertical column). Each bullet should be horizontally aligned with its corresponding 'Write an agenda here.' textbox at the same Y coordinate. All elements should form a well-organized, aligned list where bullets form a vertical column and each bullet aligns horizontally with its corresponding text.",
        focusAreas: [
            "All yellow bullet shapes (fill color #F8E175) are vertically aligned (same X coordinate, forming a column)",
            "Each bullet is horizontally aligned with its corresponding 'Write an agenda here.' textbox (same Y coordinate)",
            "There are 4 yellow bullets that form a vertical column",
            "Each of the 4 agenda textboxes aligns with its corresponding bullet",
            "Visual consistency and organization of agenda items",
            "Overall layout and alignment of bullets and text"
        ],
        expectedChanges: [
            "Yellow bullets are vertically aligned (same X coordinate, forming a column)",
            "Each bullet aligns horizontally with its corresponding text (same Y coordinate)",
            "Improved visual organization and alignment of agenda bullets"
        ]
    }
];
