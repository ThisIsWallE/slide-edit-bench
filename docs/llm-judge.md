# LLM-as-a-judge

Deterministic checks are great at geometry ("are these four boxes the same width?") but cannot tell whether a slide *looks* right or whether the edit matches the intent of a loosely worded request. For that, each task can contain an `llm_judge` check that runs a two-stage, vision-based judge.

## Pipeline

```
input.pptx ──render──▶ PNG ─┐
input slide model ──────────┼─▶ Question generator ──▶ 1–10 weighted yes/no-style questions
task prompt + hints ────────┘          (cached in judge-questions.md)
                                                │
submission.pptx ──render──▶ PNG ─┐              ▼
submission slide model ──────────┴─▶ Answer evaluator ──▶ score 0–100 per question + reasoning
                                                │
                                                ▼
                                weighted mean = judge score (pass ≥ 70)
```

1. **Question generator** looks at the *initial* slide (image + slide model), the task prompt and optional hints from the check (`criteria`, `focusAreas`, `expectedChanges`). It decides how many questions the task needs (simple → 2–3, complex → up to 10) and tags each with a category: `structure`, `content`, `formatting`, `layout`, `compliance`.
2. **Answer evaluator** scores every question against the *result* slide, again using both the rendered image and the slide model. It is instructed to use the image for visual judgements and the slide model for exact measurements and counts, and to cite both in its reasoning.
3. The judge score is the weighted mean of the question scores.

Generating questions from the *before* state - not from the submission - keeps the rubric fixed per task, so every agent is graded against the same questions. The questions are cached in `tasks/<suite>/<case>/judge-questions.md`; the cached files are committed, so runs are comparable out of the box. Delete a file to regenerate its questions.

## Combining with deterministic checks

For a task with both kinds of checks:

```
score = static_pass_rate × (1 − w) + judge_score × w        (w = check.weight, default 0.5)
```

Tasks whose only check is an `llm_judge` always run the judge; otherwise it is opt-in (`--judge`), because it needs an API key and LibreOffice.

## Configuration

| variable | default | |
|---|---|---|
| `GOOGLE_API_KEY` | – | Google AI Studio key |
| `JUDGE_MODEL` | `gemini-2.5-flash` | any Gemini vision model |
| `JUDGE_PASS_THRESHOLD` | `70` | pass/fail cut-off for the judge check |
| `SOFFICE_PATH` | auto | LibreOffice binary used for rendering |

## Writing an `llm_judge` check

```ts
{
    name: "llm_judge",
    description: "Fourth column added and aligned",
    slideId: 257,
    criteria: "A fourth column has been added and all columns are aligned.",
    focusAreas: ["Equal spacing between columns", "Consistent sizing"],
    expectedChanges: ["Fourth column added"],
    weight: 0.5,
}
```

The source lives in [`src/judge/`](../src/judge): prompts in `utils/prompt-templates.ts`, the two agents in `agents/`.
