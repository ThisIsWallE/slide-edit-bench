import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import * as path from "node:path";
import { pathToFileURL } from "node:url";
import { REPO_ROOT } from "./python.js";
import type { CheckSuite } from "./schema.js";

export const TASKS_DIR = path.join(REPO_ROOT, "tasks");

export type Difficulty = "simple" | "medium" | "complex";

export interface Task {
    /** `<suite>/<case>`, e.g. `basic-shapes/4-simple` */
    id: string;
    suite: string;
    dir: string;
    difficulty: Difficulty | "unknown";
    inputPath: string;
    /** Hand-made target deck, available for some PPTC-derived tasks. */
    referencePath?: string;
}

function difficultyOf(caseName: string): Task["difficulty"] {
    const match = caseName.match(/(simple|medium|complex)$/);
    return (match?.[1] as Difficulty) ?? "unknown";
}

/** All tasks, sorted by suite and numeric case id. */
export async function listTasks(): Promise<Task[]> {
    const tasks: Task[] = [];
    for (const suite of (await readdir(TASKS_DIR)).sort()) {
        const suiteDir = path.join(TASKS_DIR, suite);
        if (!existsSync(path.join(suiteDir))) continue;
        let cases: string[];
        try {
            cases = await readdir(suiteDir);
        } catch {
            continue;
        }
        for (const name of cases) {
            const dir = path.join(suiteDir, name);
            if (!existsSync(path.join(dir, "checks.ts"))) continue;
            const reference = path.join(dir, "reference.pptx");
            tasks.push({
                id: `${suite}/${name}`,
                suite,
                dir,
                difficulty: difficultyOf(name),
                inputPath: path.join(dir, "input.pptx"),
                referencePath: existsSync(reference) ? reference : undefined,
            });
        }
    }
    const key = (t: Task) => [t.suite, parseInt(t.id.split("/")[1], 10), t.id] as const;
    return tasks.sort((a, b) => {
        const [sa, na, ia] = key(a);
        const [sb, nb, ib] = key(b);
        return sa.localeCompare(sb) || na - nb || ia.localeCompare(ib);
    });
}

export async function getTask(id: string): Promise<Task> {
    const task = (await listTasks()).find((t) => t.id === id);
    if (!task) throw new Error(`Unknown task "${id}". Run \`npm run cli -- list\` to see all task ids.`);
    return task;
}

export async function loadPrompt(task: Task): Promise<string> {
    return (await readFile(path.join(task.dir, "prompt.md"), "utf-8")).trim();
}

export async function loadChecks(task: Task): Promise<CheckSuite> {
    const mod = await import(pathToFileURL(path.join(task.dir, "checks.ts")).href);
    return mod.checks as CheckSuite;
}
