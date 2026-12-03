#!/usr/bin/env node
/**
 * SlideEditBench command line.
 *
 *   list                                  list all task ids
 *   show <task>                           print a task's prompt and file paths
 *   extract <deck.pptx>                   print the slide model as JSON
 *   evaluate <task> <deck.pptx> [--judge] score one submission
 *   run <submissions-dir> [--judge]       score a folder of submissions
 *                                         (<dir>/<suite>/<case>.pptx)
 *   baseline [--reference]                score the unedited inputs (or the
 *                                         reference decks) as a sanity check
 */
import "dotenv/config";
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import * as path from "node:path";
import { evaluateSubmission, type EvaluationResult } from "./evaluate.js";
import { extractPresentation } from "./python.js";
import { getTask, listTasks, loadPrompt, type Task } from "./tasks.js";

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(`--${name}`);
const option = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
};
const positional = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1] === "--out"));

function pct(n: number, d: number): string {
    return d === 0 ? "-" : `${((100 * n) / d).toFixed(1)}%`;
}

function summarize(results: EvaluationResult[]): string {
    const rows: string[] = ["| group | tasks | checks passed | mean score |", "|---|---:|---:|---:|"];
    const groups = new Map<string, EvaluationResult[]>();
    for (const r of results) {
        for (const key of ["all", r.taskId.split("/")[0], r.difficulty]) {
            groups.set(key, [...(groups.get(key) ?? []), r]);
        }
    }
    for (const [key, rs] of groups) {
        const passed = rs.reduce((s, r) => s + r.passed, 0);
        const total = rs.reduce((s, r) => s + r.totalTests, 0);
        const mean = rs.reduce((s, r) => s + (r.weightedScore ?? 0), 0) / rs.length;
        rows.push(`| ${key} | ${rs.length} | ${passed}/${total} (${pct(passed, total)}) | ${mean.toFixed(1)} |`);
    }
    return rows.join("\n");
}

async function scoreMany(pairs: { task: Task; deck: string }[], judge: boolean): Promise<EvaluationResult[]> {
    const results: EvaluationResult[] = [];
    const concurrency = Number(option("concurrency") ?? 4);
    let next = 0;
    async function worker() {
        while (next < pairs.length) {
            const { task, deck } = pairs[next++];
            try {
                const r = await evaluateSubmission(task, deck, { judge });
                results.push(r);
                console.log(`${r.weightedScore?.toFixed(1).padStart(6)}  ${r.passed}/${r.totalTests}  ${task.id}`);
            } catch (error) {
                console.error(`  error   ${task.id}: ${(error as Error).message}`);
            }
        }
    }
    await Promise.all(Array.from({ length: concurrency }, worker));
    return results.sort((a, b) => a.taskId.localeCompare(b.taskId));
}

async function writeReport(results: EvaluationResult[], label: string) {
    const out = option("out") ?? path.join("results", `${label}-${new Date().toISOString().slice(0, 16).replace(/:/g, "-")}`);
    await mkdir(out, { recursive: true });
    await writeFile(path.join(out, "results.json"), JSON.stringify(results, null, 2));
    const summary = summarize(results);
    await writeFile(path.join(out, "summary.md"), `# ${label}\n\n${summary}\n`);
    console.log(`\n${summary}\n\nReport written to ${out}/`);
}

async function main() {
    const [command, ...rest] = positional;
    switch (command) {
        case "list": {
            for (const t of await listTasks()) console.log(t.id);
            return;
        }
        case "show": {
            const task = await getTask(rest[0]);
            console.log(`Task:      ${task.id} (${task.difficulty})`);
            console.log(`Input:     ${task.inputPath}`);
            if (task.referencePath) console.log(`Reference: ${task.referencePath}`);
            console.log(`\nPrompt:\n${await loadPrompt(task)}`);
            return;
        }
        case "extract": {
            console.log(JSON.stringify(await extractPresentation(rest[0]), null, 2));
            return;
        }
        case "evaluate": {
            const task = await getTask(rest[0]);
            const result = await evaluateSubmission(task, rest[1], { judge: flag("judge") });
            for (const r of result.results) {
                console.log(`${r.status === "passed" ? "PASS" : "FAIL"}  ${r.testName}${r.status === "failed" && r.message ? `\n      ${r.message.split("\n")[0]}` : ""}`);
            }
            console.log(`\nScore: ${result.weightedScore?.toFixed(1)} (${result.passed}/${result.totalTests} checks passed)`);
            return;
        }
        case "run": {
            const dir = rest[0];
            const pairs = (await listTasks())
                .map((task) => ({ task, deck: path.join(dir, `${task.id}.pptx`) }))
                .filter((p) => existsSync(p.deck));
            if (pairs.length === 0) throw new Error(`No submissions found. Expected files like ${dir}/basic-shapes/4-simple.pptx`);
            await writeReport(await scoreMany(pairs, flag("judge")), path.basename(path.resolve(dir)));
            return;
        }
        case "baseline": {
            const useReference = flag("reference");
            const pairs = (await listTasks())
                .filter((t) => !useReference || t.referencePath)
                .map((task) => ({ task, deck: (useReference ? task.referencePath : task.inputPath)! }));
            await writeReport(await scoreMany(pairs, flag("judge")), useReference ? "reference" : "unedited-input");
            return;
        }
        default:
            console.log(
                "Usage: npm run cli -- <list|show|extract|evaluate|run|baseline> ...\n" +
                    "See README.md for details.",
            );
            process.exitCode = command ? 1 : 0;
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
