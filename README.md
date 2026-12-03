# SlideEditBench

**A benchmark for AI agents that edit PowerPoint slides.**

SlideEditBench measures whether an agent can carry out the kind of layout edits people actually ask for: *"add a fourth column and align everything"*, *"delete the 2019 point from the timeline and redistribute the rest"*, *"make the blue box taller and resize the text accordingly"*. Each task is a real `.pptx` plus a natural-language request. The agent returns an edited `.pptx`, which is scored by **deterministic geometry checks** and a **vision-based LLM-as-a-judge**.

- **243 tasks** in two suites: 40 hand-built shape-layout tasks, and 203 harder layout tasks built on the slide decks of the published [PPTC benchmark](https://github.com/gydpku/PPTC) (Guo et al., 2023).
- **1,523 deterministic checks** (counts, alignment, equal spacing, sizes, boundaries, text and formatting) and **268 LLM-judge rubrics**.
- **Agent-agnostic.** The only interface is *.pptx in → .pptx out*, so python-pptx scripts, Office add-ins, computer-use agents and code-generating LLMs can all be compared on the same footing.
- **Runs locally or as a service.** A CLI for batch evaluation, plus an HTTP API for evaluating remote agents (AgentBeats-style "green agent").

> **Context.** SlideEditBench was built as part of UC Berkeley's **CS294 *Agentic AI*** course. Alongside it, the project developed a slide-editing agent harness, which became the basis of a startup spun out of the course. **That harness and all of its benchmark results are proprietary and are not part of this repository.** This repository contains only the benchmark: the tasks, the evaluator, and the LLM-as-a-judge.

---

## Contents

- [How evaluation works](#how-evaluation-works)
- [The tasks](#the-tasks)
- [Quick start](#quick-start)
- [Evaluating your agent](#evaluating-your-agent)
- [Check reference](#check-reference)
- [Design decisions](#design-decisions)
- [Validating the benchmark](#validating-the-benchmark)
- [Limitations](#limitations)
- [Repository layout](#repository-layout)

---

## How evaluation works

```
          ┌──────────────┐   prompt.md    ┌─────────────┐
          │  input.pptx  │ ─────────────▶ │  your agent │
          └──────────────┘                └──────┬──────┘
                                                 │ edited .pptx
                                                 ▼
                                   ┌──────────────────────────┐
                                   │ extractor (python-pptx)  │  ── slide model (JSON):
                                   └────────────┬─────────────┘     ids, geometry in px,
                                                │                   text, fills, borders
                      ┌─────────────────────────┴─────────────────────────┐
                      ▼                                                   ▼
        ┌───────────────────────────┐                     ┌───────────────────────────────┐
        │   deterministic checks    │                     │        LLM-as-a-judge         │
        │  count · align · spacing  │                     │ rubric from the *before* slide│
        │  size · bounds · text     │                     │ scored on the *after* slide   │
        └─────────────┬─────────────┘                     └───────────────┬───────────────┘
                      └──────────── score = static × (1−w) + judge × w ───┘
```

1. **Extract.** `extractor/extract.py` turns any `.pptx` into a compact, tool-independent *slide model*. Every shape keeps its OOXML id, type, geometry in pixels (`pos.topLeft`, `pos.center`, `size.w`, …), text with light formatting markup, fill, border and rotation. Group members are resolved to slide coordinates.
2. **Check.** Each task's `checks.ts` lists typed assertions over that model, written in a small DSL (see the [check reference](#check-reference)). The checks are tolerant on purpose: alignment allows a few pixels of slack, and *filtered* checks pass when enough shapes agree, so an extra unrelated shape doesn't fail an otherwise correct layout.
3. **Judge.** Layout quality and request intent are hard to pin down with geometry alone. A two-stage vision judge first writes a task-specific rubric from the **initial** slide and the request (1–10 weighted questions, cached per task), then scores the **edited** slide against it using both the rendered image and the slide model. Details: [docs/llm-judge.md](docs/llm-judge.md).
4. **Score.** `weightedScore = staticPassRate × (1 − w) + judgeScore × w`, with `w = 0.5` by default. The CLI reports scores per task, per suite and per difficulty.

## The tasks

| suite | tasks | simple | medium | complex | what it covers |
|---|---:|---:|---:|---:|---|
| `basic-shapes` | 40 | 10 | 23 | 7 | Purpose-built slides with columns, boxes, lines and text: add, align, distribute, resize, restyle |
| `pptc-enhanced` | 203 | 55 | 118 | 30 | Single slides from the 50 PPTC decks (timelines, team pages, agendas, charts, maps, flowcharts, tables), with new layout requests written for this benchmark |

### From PPTC to layout editing

The `pptc-enhanced` suite reuses the slide decks of **PPTC** ([Guo et al., 2023](https://arxiv.org/abs/2311.01767), [repo](https://github.com/gydpku/PPTC), MIT). The 50 `long_slides` decks are real presentation templates of 20–30 slides each. PPTC pairs them with multi-turn instructions that each change a single attribute and are graded by comparing API calls and file attributes, for example *"make the title on slide 3 black"* or *"rotate the first image on slide 4 by 75°"*.

SlideEditBench keeps the decks but asks for something harder:

| | PPTC (original) | SlideEditBench `pptc-enhanced` suite |
|---|---|---|
| unit of work | multi-slide deck, multi-turn session | one slide per task |
| request | change one attribute of one object | restructure a layout: delete or add elements, then realign, redistribute or resize the rest |
| what the agent must work out | which API call to make | the target geometry of many shapes at once, preserving everything else |
| grading | API sequence / attribute match | geometry checks (alignment, spacing, sizes, bounds, counts) plus a vision LLM judge |

Each `pptc-enhanced` task isolates one slide of a PPTC deck. The case id encodes its origin: `25c-medium` is the third task on PPTC deck `25`. All 50 decks are used, with 3–7 tasks each. All requests, checks and judge rubrics were written for SlideEditBench; no PPTC instructions are reused.

Each task lives in `tasks/<suite>/<case>/`:

```
tasks/pptc-enhanced/25c-medium/
├── input.pptx           # the deck to edit
├── prompt.md            # the request, verbatim
├── checks.ts            # deterministic checks + llm_judge config
├── judge-questions.md   # cached LLM-judge rubric (committed for comparability)
└── reference.pptx       # a hand-made target (72 pptc-enhanced tasks)
```

Some example requests:

| task | request |
|---|---|
| `basic-shapes/4-simple` | Add a fourth column to the existing columns and align |
| `basic-shapes/12-complex` | Please add a forth horizontal box underneath that has the takeaway of the three boxes. Make it have black filling with red borders and white text. Add the summary yourself. Align everything accordingly… |
| `pptc-enhanced/0c-medium` | Please change the left and the right side of the slide, make sure all the text now aligns to the right. |
| `pptc-enhanced/25c-medium` | Please delete the 2019 point off the timeline and align/distribute the remaining points accordingly. |
| `pptc-enhanced/26b-complex` | Add a 3rd row (2x3 grid) to the services – just copy the Services 3 and 4, make all smaller so that they fit the slide, and change them to "Service Five" and "Service Six". |

The typos and shorthand ("Pls", "forth") are intentional: they are how people actually write requests.

## Quick start

Requirements: Node ≥ 20 and Python ≥ 3.10. LibreOffice is only needed for the LLM judge (to render slides).

```bash
git clone https://github.com/ThisIsWallE/slide-edit-bench.git
cd slide-edit-bench
npm install
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
npm test
```

Browse the tasks:

```bash
npm run cli -- list
npm run cli -- show pptc-enhanced/25c-medium
npm run cli -- extract tasks/pptc-enhanced/25c-medium/input.pptx | head -50
```

Score a single edited deck:

```bash
npm run cli -- evaluate pptc-enhanced/49b-medium tasks/pptc-enhanced/49b-medium/reference.pptx
```

```
PASS  count_shapes - Slide 263 (filtered)
PASS  count_shapes - Slide 263 (filtered)
PASS  count_shapes - Slide 263 (filtered)
PASS  The 3 remaining main point titles should be horizontally aligned
PASS  The 3 remaining descriptions should be horizontally aligned
PASS  The 3 remaining main point titles should have equal horizontal spacing

Score: 100.0 (6/6 checks passed)
```

To enable the LLM judge, copy `.env.example` to `.env`, set `GOOGLE_API_KEY`, install LibreOffice, and add `--judge`.

## Evaluating your agent

### Offline (batch)

Have your agent write one deck per task to `<dir>/<suite>/<case>.pptx`, then run:

```bash
npm run cli -- run path/to/outputs            # deterministic checks only
npm run cli -- run path/to/outputs --judge    # + LLM judge
```

This writes `results/<name>-<timestamp>/results.json` (every check with its actual and expected values) and a `summary.md` broken down by suite and difficulty.

### Online (HTTP API)

```bash
npm run serve                                  # http://localhost:5050
```

| method | endpoint | |
|---|---|---|
| `GET` | `/tasks` | all task ids with suite and difficulty |
| `GET` | `/tasks/:suite/:case` | prompt, difficulty and the slide model of the input |
| `GET` | `/tasks/:suite/:case/input.pptx` | the deck to edit |
| `POST` | `/tasks/:suite/:case/evaluate[?judge=1]` | raw `.pptx` body → full result JSON |

```bash
curl -s localhost:5050/tasks/pptc-enhanced/49b-medium | jq .prompt
curl -s -X POST --data-binary @edited.pptx localhost:5050/tasks/pptc-enhanced/49b-medium/evaluate | jq .weightedScore
```

### Rules of the road

- Edit the deck in place where you can. Checks address shapes by OOXML id. If your tool regenerates the whole deck, slides are re-matched by position, but shapes need to keep their ids.
- Only `input.pptx` and `prompt.md` are inputs. `checks.ts`, `judge-questions.md` and `reference.pptx` are evaluation artefacts and must not be shown to the agent.

## Check reference

All checks are type-checked against [`src/schema.ts`](src/schema.ts). Shapes are selected by `shapeId` or by a `filter` (`shapeType`, `autoShapeType` such as `"roundRect"`, `fillColor`, `rawText`, `rawTextContains`, a row position `pos.topLeft`, or any property via `where: { "size.h": 305.5 }`).

| check | passes when | count |
|---|---|---:|
| `count_shapes` | the number of matching shapes equals `expected` | 358 |
| `filtered_equality` | at least `minMatchCount` matching shapes share a value (e.g. `pos.topLeft[1]`, `size.w`) | 451 |
| `all_are_equal` / `none_are_equal` | listed shapes share (or don't share) a value | 189 |
| `filtered_spacing` / `equal_spacing` | gaps between consecutive shapes are equal (optionally per row/column) | 135 |
| `within_boundaries` | every shape keeps a margin to the slide edges | 136 |
| `includes` / `not_includes` | text or formatting markup contains a string (e.g. `bold="true"`) | 107 |
| `equals`, `greater_than`, `less_than`, … | a property compares to a constant or to another shape | 115 |
| `slide_fill_distribution` | shapes cover at least a given share of the slide width | 26 |
| `line_validation` | lines are vertical, equally long and divide the text boxes | 3 |
| `bar_percentage` | a progress bar is the right fraction of its track | 3 |
| `llm_judge` | the judge's weighted rubric score is ≥ 70 | 268 |

Example (`tasks/basic-shapes/4-simple/checks.ts`, abridged):

```ts
export const checks: CheckSuite = [
    { name: "count_shapes", slideId: 257, filter: { autoShapeType: "roundRect" }, expected: 4 },
    { name: "filtered_equality", description: "Columns are top-aligned",
      slideId: 257, filter: { autoShapeType: "roundRect" }, key: "pos.topLeft[1]", minMatchCount: 4 },
    { name: "filtered_spacing", description: "Columns are evenly spaced",
      slideId: 257, filter: { autoShapeType: "roundRect" }, direction: "horizontal", minMatchCount: 4 },
    { name: "within_boundaries", slideId: 257, minMargin: 10 },
    { name: "llm_judge", slideId: 257,
      criteria: "A fourth column has been added and all columns are properly aligned.",
      focusAreas: ["Equal spacing between all columns", "Consistent sizing across all columns"] },
];
```

A step-by-step guide to writing new tasks is in [docs/writing-checks.md](docs/writing-checks.md).

## Design decisions

- **Score the file, not the trajectory.** Agents differ wildly in how they act (API calls, XML patches, GUI clicks), but they all produce a deck. Grading only the resulting `.pptx` keeps the benchmark neutral between approaches.
- **An open intermediate representation.** Checks read a documented JSON slide model ([`src/model.ts`](src/model.ts)) instead of raw XML. Geometry is in pixels (1 px = 9525 EMU), and group children are converted to slide coordinates, so `pos.center[0]` means the same thing for a grouped icon and a free-floating one.
- **Tolerant checks.** Real edits are never pixel-perfect. Equality allows a few pixels, and `minMatchCount` lets a check pass when the intended group is correct, even if the agent added another shape of the same kind.
- **Fixed rubrics for the judge.** The judge's questions are generated from the *before* state and the request, then cached and committed. Every agent is graded against the same rubric, and a submission cannot steer the questions it is graded on.
- **Two signals, one score.** Deterministic checks are precise but narrow; the judge is broad but noisy. The weighted combination is reported along with both parts, so either can be analysed on its own.

## Validating the benchmark

Two sanity checks, deterministic checks only (`npm run cli -- baseline` and `baseline --reference`), on the 72 tasks that ship with a hand-made reference deck:

| submission | deterministic checks passed |
|---|---:|
| unedited `input.pptx` (do nothing) | 65.7 % |
| hand-made `reference.pptx` | 87.9 % |

The do-nothing baseline is well above zero because many checks guard against collateral damage ("the title is still there", "four images remain"). An agent that breaks the slide loses those points. The references don't reach 100 % because they were made by hand and are not pixel-perfect: some checks are deliberately stricter than a quick manual edit. The gap between the two rows is the signal the benchmark measures.

Extractor fidelity: on the original task decks, the open extractor matches the geometry, types, text and styles used by the checks on more than 98 % of shape properties compared with the internal model the checks were first written against.

## Limitations

- **Rendering.** The judge sees slides rendered by LibreOffice, which can differ slightly from PowerPoint, especially for fonts and auto-fit text.
- **Judge variance.** The judge uses `gemini-2.5-flash` at low temperature. Scores still vary a little between runs, so average over several runs if you compare close systems.
- **Single-slide focus.** Almost every task edits one slide. Multi-slide restructuring is out of scope for now.
- **Data cleaning.** While open-sourcing, 28 tasks whose checks pointed at an outdated slide id were re-pointed to their slide, and 19 checks (in 15 tasks) that referenced shapes not present in the input deck were removed.

## Repository layout

```
extractor/        python-pptx slide-model extractor and LibreOffice renderer
src/
  model.ts        slide model types
  schema.ts       check DSL (zod)
  checks/         deterministic check implementations
  judge/          two-stage LLM-as-a-judge (question generator, answer evaluator, prompts)
  evaluate.ts     scoring a single submission
  cli.ts          list / show / extract / evaluate / run / baseline
  server.ts       HTTP API
tasks/            243 tasks (input deck, prompt, checks, judge rubric, optional reference)
docs/             writing checks, LLM judge
tests/            end-to-end tests
```

## Acknowledgements

Thanks to **Tim Offermanns** for his help building the benchmark cases, and to **Emil Scheffer** and **Paul Ostarek** for their work on the wider project.

## Citation

```bibtex
@misc{hecker2025slideeditbench,
  title  = {SlideEditBench: Evaluating AI Agents on Real-World PowerPoint Layout Edits},
  author = {Hecker, Nicolas},
  year   = {2025},
  note   = {Developed in UC Berkeley CS294 Agentic AI},
  url    = {https://github.com/ThisIsWallE/slide-edit-bench}
}
```

If you use the `pptc-enhanced` suite, please also cite PPTC, whose decks it is built on:

```bibtex
@article{guo2023pptc,
  title   = {PPTC Benchmark: Evaluating Large Language Models for PowerPoint Task Completion},
  author  = {Guo, Yiduo and Zhang, Zekai and Liang, Yaobo and Zhao, Dongyan and Nan, Duan},
  journal = {arXiv preprint arXiv:2311.01767},
  year    = {2023}
}
```

## License

Code, prompts, checks and judge rubrics are released under the [MIT License](LICENSE). The decks in `tasks/pptc-enhanced` are single slides taken from the PPTC benchmark (MIT), whose decks are in turn based on free templates (Canva, SlidesCarnival); see [tasks/NOTICE.md](tasks/NOTICE.md).
