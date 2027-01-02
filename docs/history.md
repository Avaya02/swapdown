# How Swapdown was built

Plans, results and decisions for v1 to v3, kept for reference. Nothing here is an instruction. Current work is in [CLAUDE.md](../CLAUDE.md), and the [guide](guide.md) has the current results.

The v1 plan names a rented RTX 4090. The runs used a Modal L40S instead.

## v1: one job, end to end

v1 does one job: turn the text of an Indian GST invoice into JSON.

1. **Generate:** code writes synthetic invoices with an answer key, in at least 12 layouts.
2. **Teach:** the teacher model extracts each invoice. Every call is saved as a trace.
3. **Check:** label-free rules accept or reject each teacher answer. The answer key is never used here.
4. **Curate:** keep passing answers, remove duplicates, and split by layout so test layouts never appear in training.
5. **Train:** LoRA fine-tune of the student on a rented RTX 4090.
6. **Evaluate:** score regex rules, the base student, the trained student, the teacher and Gemini on held-out layouts, and write a report card.
7. **Serve:** an OpenAI-compatible router with four modes: off, shadow, canary, full. A student answer that fails the checker falls back to Gemini.
8. **Demo:** a landing page with a live try-it, and a read-only console.

**v2** builds the loop around a real agent, the way a team would use the kit. An example accounts-payable agent, written with LangGraph, sends its model calls through the router. Every agent step is traced with OpenTelemetry. Swapdown reads those traces, finds where answers fail, turns each failure pattern into an eval set, trains a better student on fresh teacher answers, and moves traffic only when the evals prove it is safe.

| Week | Build | Done when |
| --- | --- | --- |
| 0 | uv project, layout, Ruff, pytest, CI; Pydantic schemas; clients for Qwen3.5-9B via Ollama and for Gemini; one hand-written sample invoice | The teacher extracts the sample invoice, and Avaya can explain every line |
| 1 | GSTIN module, generator with 12+ layouts, checker, trace writer; `generate`, `teach`, `check` | One command makes 200 invoices, runs the teacher and prints field accuracy |
| 2 | Bulk teacher run on the 4090 (3,000 to 5,000 invoices), curate and split by layout, regex baseline, `eval`, report card v1 | The report card scores regex, the base student and Gemini on held-out layouts |
| 3 | Pod setup script, LoRA training, GGUF export, eval after every run | The student beats regex and its base model, and its gap to Gemini and the teacher is known |
| 4 | Router with shadow, canary and full; checker fallback to Gemini; `replay` | 1,000 replayed requests log agreement and fallback rate |
| 5 | Demo API and page, Dockerfile, deploy (API on the VPS with Coolify, web on Vercel), README | Someone else runs the demo from the README alone |
| 6 | Buffer and polish; publish the repo, and the student on Hugging Face with a model card | Repo and model public, demo live, CI green |

v1 status (2026-12-20): weeks 0 to 5 are built, except the replay and the deploy. The student beats regex and its base model, but does not clear the go-live bar (checker pass 62.0% against 75%). The rest of v1 moves into v2 step 5.

## v2: the loop around a real agent

| Step | Build | Done when |
| --- | --- | --- |
| 1. Agent | `agent/graph.py`: an accounts-payable agent in LangGraph (extract, validate, then approve or send to review). Its extract step calls `[agent] model`, the router by default, like any OpenAI-compatible API; `swapdown agent` | With the router running, `swapdown agent --count 20` prints each invoice's decision, the reasons, and which model answered |
| 2. Tracing | OpenTelemetry spans for every agent step, named by the GenAI semantic conventions and written to `data/otel/`; `ingest.py` turns the model-call spans into Trace rows; `swapdown ingest` | `check`, `curate` and `eval` run on traces the agent wrote |
| 3. Failure mining | `mining.py`: embed the traces the checker rejected, cluster them, and have the teacher name each cluster; each cluster becomes an eval set in `data/evals/`; `swapdown mine` | `swapdown mine` lists named failure clusters with counts, and `swapdown eval` scores each set |
| 4. Close the loop | Fresh teacher answers for the biggest clusters, retraining, and an eval gate: a new student must beat the last one on every cluster set and on the held-out layouts | The student clears the go-live bar, or the report card says plainly why not |
| 5. Ship | The 1,000-request replay, the API deployed, the student on Hugging Face with a model card, a demo GIF, README v2 | Demo live, model public, CI green |

v2 status (2026-12-22): steps 1 to 3 are built. Mining found that the student's rejections cluster on layouts L12 (it keeps the `#` before the invoice number) and L11 (it copies the IRN). Step 4 ran on 2026-12-22: `student-v2` was trained with L12 in the mix. It gets 90.7% of the frozen `exam-v1` fully right (was 60.0%), but 88.0% of today's exam (was 90.0%), and its checker precision there is 94.96% against 95%. It failed the gate, so the router keeps `student`. Two causes: no training layout prints an IRN, so it copies the IRN on L11; and the teacher drops pack sizes ("25 kg bag") from descriptions, which the checker did not catch. Round two fixes both: training layouts L14 and L15 print an IRN, and the checker rejects item names that are cut short. That rule was written after seeing the exam errors, so its 100% precision there is not a blind result. `student-v3` passed the gate the same day: 99.3% of today's exam fully right (Gemini also 99.3%, the teacher 93.3%, the first student 90.0%) and 98.7% of `exam-v1`. The router now uses it.

The 1,000-request replay ran on 2026-12-22 in shadow mode: no errors, 98.5% of answers matched Gemini on every field, 1.3% rejected by the checker, $1.06. `student-v3` is on Hugging Face at `Avaya03/swapdown-gst-invoice-2b`. The improve loop then ran once end to end on 80 wholesale-discount invoices (L18), a style the student had never seen. The safety switch tripped after 20 answers. `student-v4` got all 35 new tests right but fell to 93.3% on today's exam and 92.0% on `exam-v1`, because it copies the IRN on L11 again, so the gate turned it away and `student-v3` stays. That run lost its connection when the Mac slept, so collecting the results is now its own step: `improve --start-at collect`. Step 5 is done: the site went live on 2026-12-25 at `swapdown.avayasharma.com` (Vercel), calling the API at `swapdown-api.avayasharma.com` (Coolify on the VPS). All 8 samples ran live with every field right, in 39 to 108 seconds each.

LangGraph and OpenTelemetry were approved on 2026-12-20. scikit-learn and Ollama's qwen3-embedding:0.6b were approved for step 3 on 2026-12-21.

## v3: someone else's calls

Agreed on 2026-12-25. The project was meant to stop here. On 2026-12-29 v4 replaced that plan.

| Step | Build | Done when |
| --- | --- | --- |
| 1. Accept real calls | The router saves every live call and passes other steps, tools and streams to the big model; `import`; `review` | Calls with no answer key go in, and a scored student comes out |
| 2. Scan | `swapdown scan` ranks an agent's steps by cost and by how easily a small model could take them; the example agent gets more model steps | `scan` names the step worth replacing, with its cost |
| 3. UI, UX and speed | Results on the home page, fields shown as they are written, a paste box, a console that explains itself | Avaya is happy to show it |

v3 status (2026-12-25): step 1 is built. The path from a log to a scored student has run on synthetic invoices standing in for a company's log. Training on real answers followed on 2026-12-28, in a private folder outside this repo; the result is in the console's Training tab. Step 2 is built (2026-12-26): the agent now also files approved invoices under a category and writes the reviewer a note, and `scan` picks invoice reading as the step to replace. Step 3 is built (2026-12-26): the home page shows the results and the scan, a live run fills in field by field, visitors can paste an invoice, and the console explains the safety switch and merges failure groups that are one problem. It is live.

## README plan

In this order: a one-line pitch, a demo GIF, headline results, how it works (a Mermaid diagram), a 5-command quickstart, bring your own logs (the trace format, plus a note to check your provider's terms before training on its outputs), the full report card, limits and what's synthetic, credits, license.
