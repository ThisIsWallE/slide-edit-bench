import type { Presentation } from "../model.js";
import { TNumericalValueTestSchema, TTestResult } from "../schema.js";
import { getShapeProperty, getShapes } from "./utils.js";

export function validateNumericalValueTest(
    presentation: Presentation,
    test: TNumericalValueTestSchema,
    startTime: number
): TTestResult {
    // If filter is provided, find the shape by filter
    let shapeId = test.shapeId;
    if (test.filter && !shapeId) {
        const shapes = getShapes(presentation, test.slideId, test.filter);
        if (shapes.length === 0) {
            return {
                testName: test.description || `${test.name} - ${test.key}`,
                status: "failed",
                message: `No shapes found matching the filter`,
                executionTime: Date.now() - startTime,
            };
        }
        if (shapes.length > 1) {
            return {
                testName: test.description || `${test.name} - ${test.key}`,
                status: "failed",
                message: `Multiple shapes (${shapes.length}) found matching the filter, expected exactly 1`,
                executionTime: Date.now() - startTime,
            };
        }
        shapeId = shapes[0].id;
    }
    
    if (!shapeId) {
        return {
            testName: test.description || `${test.name} - ${test.key}`,
            status: "failed",
            message: "Either 'shapeId' or 'filter' must be provided",
            executionTime: Date.now() - startTime,
        };
    }

    const actual = getShapeProperty(
        presentation,
        test.slideId,
        shapeId,
        test.key
    );
    
    const expected =
        test.compareShapeId !== undefined
            ? getShapeProperty(presentation, test.slideId, test.compareShapeId, test.compareKey ?? test.key)
            : test.expected!;

    let passed = false;
    switch (test.name) {
        case "greater_than":
            passed = actual > expected;
            break;
        case "less_than":
            passed = actual < expected;
            break;
        case "greater_than_or_equal":
            passed = actual >= expected;
            break;
        case "less_than_or_equal":
            passed = actual <= expected;
            break;
    }
    
    return {
        testName: test.description || `${test.name} - Slide ${test.slideId}, Shape ${shapeId}, ${test.key}`,
        status: passed ? "passed" : "failed",
        message: passed ? undefined : `Expected ${test.key} ${test.name.replace(/_/g, ' ')} ${expected}, got ${actual}`,
        actual,
        expected,
        executionTime: Date.now() - startTime,
    };
}
