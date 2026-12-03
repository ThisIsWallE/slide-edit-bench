/**
 * HTTP interface for evaluating remote agents (AgentBeats-style "green agent").
 *
 *   GET  /tasks                          list tasks
 *   GET  /tasks/:suite/:case             prompt + metadata (+ slide model of the input)
 *   GET  /tasks/:suite/:case/input.pptx  the deck to edit
 *   POST /tasks/:suite/:case/evaluate    body: the edited .pptx (raw bytes)
 *                                        query: ?judge=1 to run the LLM judge
 */
import "dotenv/config";
import express from "express";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { evaluateSubmission } from "./evaluate.js";
import { extractPresentation } from "./python.js";
import { getTask, listTasks, loadPrompt } from "./tasks.js";

const app = express();
const port = Number(process.env.PORT ?? 5050);

app.get("/tasks", async (_req, res) => {
    const tasks = await listTasks();
    res.json(tasks.map(({ id, suite, difficulty }) => ({ id, suite, difficulty })));
});

app.get("/tasks/:suite/:case", async (req, res) => {
    try {
        const task = await getTask(`${req.params.suite}/${req.params.case}`);
        res.json({
            id: task.id,
            difficulty: task.difficulty,
            prompt: await loadPrompt(task),
            input: `/tasks/${task.id}/input.pptx`,
            slideModel: await extractPresentation(task.inputPath),
        });
    } catch (error) {
        res.status(404).json({ error: (error as Error).message });
    }
});

app.get("/tasks/:suite/:case/input.pptx", async (req, res) => {
    try {
        const task = await getTask(`${req.params.suite}/${req.params.case}`);
        res.download(task.inputPath, `${req.params.suite}-${req.params.case}.pptx`);
    } catch (error) {
        res.status(404).json({ error: (error as Error).message });
    }
});

app.post(
    "/tasks/:suite/:case/evaluate",
    express.raw({ type: () => true, limit: "200mb" }),
    async (req, res) => {
        let dir: string | undefined;
        try {
            const task = await getTask(`${req.params.suite}/${req.params.case}`);
            if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
                res.status(400).json({ error: "Send the edited .pptx as the raw request body." });
                return;
            }
            dir = await mkdtemp(path.join(tmpdir(), "seb-submission-"));
            const deck = path.join(dir, "submission.pptx");
            await writeFile(deck, req.body);
            const judge = req.query.judge === "1" || req.query.judge === "true";
            res.json(await evaluateSubmission(task, deck, { judge }));
        } catch (error) {
            res.status(500).json({ error: (error as Error).message });
        } finally {
            if (dir) await rm(dir, { recursive: true, force: true });
        }
    },
);

app.listen(port, () => console.log(`SlideEditBench listening on http://localhost:${port}`));
