# Swapdown

An open-source Python kit that finds a job an app pays a big model for, trains a small model to do it, proves with tests that the small model is good enough, and switches traffic over safely. v1 to v3 are built and live, with one example job: Indian GST invoices to JSON. v4, a hosted app, is the current work (last section).

`README.md` is the short introduction: keep it short and plain. `docs/guide.md` has the pipeline, every command, the full results and the limits. `docs/history.md` has past plans and results; read it only when a question is about the past.

## Commands

```bash
uv run pytest tests/test_scan.py                 # one file, while working
uv run ruff format && uv run ruff check && uv run pytest   # all three, before a step is done
cd web && npm run lint && npm run build          # after any change in web/
uv run swapdown --help                           # every command, grouped by purpose
createdb swapdown_test                           # once: without it the hosted app's tests are skipped
uv sync --group names                            # once: the model that finds names; a plain uv sync removes it
uv run swapdown app                              # the hosted app's API; its pages: cd web && npx next dev -H localhost
```

## Working with Avaya

Avaya is a full-stack engineer (TypeScript, React, Node, Postgres) learning Python here, and must be able to explain every line in an interview.

- Before creating a file, say in a sentence or two what it is for. After a step, explain in plain words any Python idea that is new.
- At the start of a step, ask for every approval it needs in one message. Then build the whole step without check-ins.
- Always needs a yes first: any spend, with an estimated cost (GPU and API credit count); a dependency; a new top-level folder; any push or merge. The repo is public and `main` goes live.
- Work only on the current step. List other ideas at the end and leave them alone. Stop at the step's "done when" and let Avaya try it.
- Commit finished, checked work on the working branch.

## Where code goes

- `src/swapdown/jobs/<job>/`: everything specific to one job (answer shape, prompt, checker, examples), assembled as `JOB` in `job.py`. The rest of the kit sees only the `Job` object in `jobs/base.py`.
- `src/swapdown/*.py`: the logic, one purpose per module, with no printing.
- `src/swapdown/commands/`: what each command does and prints. `cli.py` only registers them. Each ends with a short summary: read, wrote, counts, time, cost.
- `src/swapdown/schemas.py`: every shape that crosses a file or network boundary, as Pydantic models. `Trace` is the public input format: keep it stable.
- `swapdown.toml`: models, prices, paths and thresholds. No model id or threshold in code. Secrets go in `.env`; keep the list of them in `docs/guide.md` current.

## Code standards

Professional, and readable by someone in their first month of Python.

- Before writing, read the closest existing module and its test, and match them. Reuse what is there: `run_model` for cached model calls, `build_client` for clients, `paths.py` for file locations, `commands/shared.py` for console, clean stops and cost checks.
- Make the smallest change that solves the problem. No options, layers or fallbacks for cases that don't exist yet.
- Plain functions and small classes. Files under about 200 lines, functions under about 30.
- Type hints on every signature, with built-in types: `list[str]`, `str | None`. Full-word names: `invoice_text`, not `inv_txt`.
- Public functions get a one-line docstring. Comments only say why, in at most 2 lines. No divider comments, no commented-out code.
- Avoid nested comprehensions, the walrus operator, custom decorators, metaclasses, generators, `functools` tricks, multiple inheritance, and lambdas other than a sort `key=` or a one-line callback.
- Sync code, except in the router and the async half of the model clients.
- Raise errors that say what went wrong and what to do. No bare `except`.

## Tests

- Tests mirror `src/swapdown/`. Every rule in a checker gets a passing and a failing case. A bug fix starts with a test that fails.
- Tests never call a real model or the network: use `httpx.MockTransport` or a small fake client, as the existing tests do.
- Fix the cause. Never loosen a test, a checker or a go-live threshold to make something pass.
- Keep live model runs to two dozen inputs or fewer, and say what each cost.

## Easy to get wrong

- Saved answers are keyed by model id, prompt and input. Changing a job's prompt or answer shape makes every saved answer stale, so every model has to be paid for again.
- `data/` and `runs/` are git-ignored and exist only on this Mac. They hold paid answers and trained models: never delete or overwrite them without asking.
- General code says "invoice" where it means any input (`invoices_scored`, `invoice_id`). It works for every job; don't rename it in passing.
- The public server reads only `demo-data/`, written by `swapdown demo-export`. Changing `data/` or `swapdown.toml` does not change the live site.
- `curate` blocks Gemini as a teacher, but not other closed models. That part of the rule below is yours to keep.
- The test that stops the kit importing a job (`tests/jobs/test_base.py`) looks only for `gst_invoice`. Extend it when adding a job.

## Rules that must hold

Training and testing:

- Never train on answers from Gemini or any other closed model: Gemini's terms forbid it, and others often do. Teachers must be Apache-2.0 or MIT. Inputs can come from anywhere, but the teacher answers them again.
- Nothing in an exam or eval set is ever trained on (`eval_sets.py`). The checker never sees the answer key.
- Lock an exam before any model runs on it. Write pass marks into `swapdown.toml` before the run they judge. When an exam changes, run `freeze-exam` first; the old one still counts.
- `improve` never changes which model is live: it opens a pull request. Once the safety switch turns a model off, only a person turns it back on.

What we say in public:

- Numbers come only from a saved result: a report card or `web/src/lib/training-run.json`. Report losses as plainly as wins.
- Invoices are synthetic: say so wherever one appears. Contracts are real and public (CUAD v1 by The Atticus Project, CC BY 4.0): credit it wherever one appears.
- No company's private code, data, prompts or schema in this repo, and never name the company behind the real-data result. Nothing from a real call goes into `demo-data/`.

The kit outside `jobs/` never imports a job. Only the example agent may, because it is a client of one.

## v4: the hosted app

A team sends copies of its model calls. Swapdown shows which job is worth moving, compares cheaper models on it, and answers: switch now, train one, or stay. The kit stays open source.

The contracts job is on hold. The finished real-data job is the app's first customer instead, so every page shows real work and costs nothing new. All seven steps below are built. Next, each with its own yes: training from traces (GPU cost), then comparing agent steps that use tools.

| Step | Build | Done when |
| --- | --- | --- |
| 1. Workspaces | Postgres and login by invitation, one workspace per customer | Tests prove one workspace can't read another's data |
| 2. First customer | An import loads the finished job: calls, training examples, exam, answers, scores and training runs | The workspace holds them all, and running it twice adds nothing |
| 3. Pages | Calls, training data, training runs and comparison | Every page shows real rows, and says "not measured" where nothing was measured |
| 4. Verdict | Switch now, train one, or stay, from saved results | The page gives the verdict, the rule behind it and its limits |
| 5. Receive calls | A key per workspace, and an address that takes copies of new calls | A call sent with the key shows up on the calls page |
| 6. Traces and jobs | An agent's calls as one trace, one answer page per job, and a setup prompt on the Connect page | A sample agent run sent with the page's own code shows up step by step |
| 7. Compare models | A button asks cheaper models a job's own questions, a model marks the answers blind, and the page shows what each choice costs a month | A comparison started in the browser ends in a saved result with its real cost |

Later, each with its own yes: an outside team, and a public read-only demo (the contracts job may return for that). Not in scope: PDFs or images, billing, Kubernetes, microservices.

The app's code is `src/swapdown/hosted/` and `web/src/app/app/`. It is a separate server from the public router, which must never open the customers' database. The first customer's import script, data and login stay outside this repo.

On the internet its API is built from `hosted.Dockerfile`, and answers `/app-api` only when `web/src/proxy.ts` sends the shared `SWAPDOWN_PROXY_SECRET`. Only `/v1/calls`, which needs a key, is open to everyone.

Customers' data:

- Anyone can sign up, with a password or Google, and gets a new empty workspace; `sign_ups_per_day` in `swapdown.toml` caps it, and 0 closes it. Only `swapdown invite` puts someone in an existing workspace. A Google login opens an existing account only if that workspace was made by invitation, because nobody checked the email of one that signed up.
- Each customer has their own workspace, login and key. No query runs without a workspace.
- We receive a copy of each call and never sit between a customer's app and its model, so our downtime is never theirs.
- Everything saved goes through `clean.py` first, received or imported. `redact.py` finds personal details by pattern; `names.py` finds full names with a small model on our server. It misses single names, and removes the few brands named after a person.
- Calls that share a `run_id` are one trace (`traces.py`). A step name (`step`) makes a job.
- Received calls are deleted after `keep_days`, or on request. Backups keep them about a week longer.
- Comparing models sends a customer's calls to those providers, so the card says who reads them and what it costs before anyone presses "Compare models". It needs `OPENROUTER_API_KEY` and `GEMINI_API_KEY`, and we pay. An account nobody invited gets one free comparison (`free_compare.py`), with three models; the `free_` limits in `swapdown.toml` keep it to $0.50 a day on OpenRouter from everyone together. One that fails can be tried again, but still counts for that day.
- A comparison (`compare_run.py`) uses only calls with one question and no tools, made by today's most-used model. Under 100 questions it shows scores but no verdict. OpenRouter lets a new account ask one model 20 times a minute, so 120 questions take about 6 minutes.
- The grader writes what a good answer holds and marks all answers without knowing who wrote them (`grade.py`). After changing its prompt or model, run `swapdown grade-check`; its pass mark is in `swapdown.toml`.
- "Train one" is the answer only when an always-on GPU (`gpu_usd_per_month`) costs less than today's model at the customer's own calls a month.
- Deleting a call deletes the exam question copied from it and its answers. The scores stay.
- A job's label ("Worth testing", "Maybe", "Keep the big model") is a model's guess from up to 10 of its calls (`label.py`). They are sent only when someone presses "Check this job", which says who reads them. It never switches or trains anything. After changing its prompt or model, write new made-up jobs and run `swapdown label-check`. On the live server its Gemini key needs billing on, because the free tier may learn from what it is sent.
- A customer's calls are used only for that customer's model.
- A short data agreement is signed before the first call arrives.
