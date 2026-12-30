# Swapdown

**Train a small model to take over one job from a big one, prove it is good enough, and switch traffic over safely.**

**[Website](https://swapdown.avayasharma.com)** · [Result on real data](https://swapdown.avayasharma.com/results) · [Example model](https://huggingface.co/Avaya03/swapdown-gst-invoice-2b)

Your agent pays a big model for one narrow job, thousands of times a day. Swapdown is an open-source Python kit that trains a small model to do that job instead. It checks every answer, falls back to the big model when a check fails, and turns each failure into a test the next version must pass.

The example job in this repo turns the text of a synthetic Indian GST invoice into JSON. [The trained model is on Hugging Face](https://huggingface.co/Avaya03/swapdown-gst-invoice-2b).

## Result on real data

A real product uses a big model to read what AI assistants say about a brand: what they praise, what they criticise, and the exact words. We trained a 4B open model on 1,376 examples from that product, and tested it on 173 cases it had never seen.

| | Before training | After training |
| --- | ---: | ---: |
| Our 4B model | 54.0% | **86.8%** |
| Our 2B model | 26.8% | 83.4% |
| The big model in use today | | 87.1% |
| The teacher, DeepSeek V4.1 Flash | | 88.9% |

The score is the average of the praise and the criticism each model found and labelled correctly. The 4B model is level with the big one, not better: the true gap could be anywhere from 5.6 points behind to 4.8 points ahead. Claude wrote the answer key, and no person has checked all of it. The exam covers one brand and its competitors, with only 50 criticisms. We have not measured what the 4B model costs to run. The answers belong to a company, so only the numbers are public.

## Results on the example job

150 synthetic invoices in three layouts no model trained on (report card `20261223-031741`):

| | Student 2B (v3) | Base 2B, before training | Teacher 9B | Gemini 3.1 Flash-Lite |
| --- | ---: | ---: | ---: | ---: |
| Invoices with every field right | **99.3%** | 60.0% | 93.3% | 99.3% |
| The same, on the first exam, now frozen | **98.7%** | 46.0% | 81.3% | 99.3% |
| Of the answers the checker accepts, fully right | **100%** | 100% | 100% | 100% |
| Model cost per 1,000 invoices | **$0.00** | $0.00 | $0.00 | $1.08 |

In shadow mode, over 1,000 replayed invoices with no errors, the student matched Gemini on every field of **98.5%** of them, and the checker sent back **1.3%** of its answers. The replay cost $1.06 in Gemini calls. These invoices come from the same generator as the training data, so this measures agreement on familiar traffic, not on new formats.

It took three tries:

| Student | Today's exam | First exam | Gate |
| --- | ---: | ---: | --- |
| v1 | 90.0% | 60.0% | First version. It stayed in shadow mode: below the go-live bar on the first exam |
| v2 | 88.0% | 90.7% | **Turned away.** It fixed the mined failures but got worse on today's exam |
| v3 | 99.3% | 98.7% | Passed on every test |

**Read this with care.** After v2 failed, a person looked at its mistakes, added two training layouts and tightened one checking rule. So v3's score is not a fully blind result. The first exam's 60.0% is the honest starting point for a model trained once.

### The loop, run once end to end, and a retrain that lost

To test the loop, the agent was sent 80 invoices in a style the student had never seen: wholesale discounts, with a list price, a discount and a net price on every line. The style was picked because a quick probe of four new styles showed the student failing on it.

1. **The router caught it.** The student passed only 2 of its first 20 checks. The safety switch turned it off, and Gemini answered the other 60. Every rejected answer had already been replaced by Gemini's.
2. **`swapdown improve` learned from it.** It turned 35 of the 66 failed invoices into tests, had the teacher answer the rest of the traffic, and trained `student-v4` on what passed the checker: 23 minutes on a rented GPU, about $0.77.
3. **The gate turned it away.**

| Invoices fully right | Student v3 | Student v4 |
| --- | ---: | ---: |
| New discount-style tests (35 invoices v3 had failed) | 0.0% | **100.0%** |
| Today's exam (150) | **99.3%** | 93.3% |
| First exam, frozen (150) | **98.7%** | 92.0% |

v4 learned the new style from 35 examples, but an old mistake came back: on one layout it copies the long IRN code as the invoice number. So v3 stays, and discount invoices keep falling back to Gemini. This is one training run, so it does not show whether the new examples caused the slip or whether it was the luck of a retrain.

## How it works

```mermaid
flowchart LR
    G[Generate<br/>synthetic invoices,<br/>15 layouts] --> T[Teach<br/>Qwen3.5-9B<br/>extracts each one]
    T --> C[Check<br/>label-free rules,<br/>no answer key]
    C --> K[Curate<br/>keep passes, dedupe,<br/>hold out 3 layouts]
    K --> L[Train<br/>LoRA on Qwen3.5-2B]
    L --> E[Evaluate<br/>held-out layouts,<br/>report card]
    E --> R{Router}
    R -- off / shadow --> B[Big model answers]
    R -- canary / full --> S[Student answers]
    S -- checker fails --> B
```

1. **Generate.** Code writes synthetic invoices, each with an answer key, in 15 text layouts.
2. **Teach.** The teacher, Qwen3.5-9B (Apache-2.0), extracts every invoice. Each call is saved as a trace.
3. **Check.** Rules accept or reject each answer without the answer key. They check the GSTIN check character, a valid state code for the place of supply, the tax arithmetic (CGST and SGST inside a state, IGST across states), the CGST Rule 46 invoice-number format, and that every value is actually printed in the text, with item names printed in full.
4. **Curate.** Keep passing answers, drop duplicates, and remove the held-out layouts (L10, L11, L13) and every invoice in a saved eval set.
5. **Train.** bf16 LoRA on Qwen3.5-2B with Unsloth, on one rented GPU, exported as a Q8_0 GGUF.
6. **Evaluate.** Score the regex baseline, the base student, the trained student, the teacher and Gemini on held-out layouts. The base model is scored in the same Q8_0 format, so the comparison is fair.
7. **Serve.** An OpenAI-compatible router with four modes:
   - **off**: the big model answers everything.
   - **shadow**: the big model answers and the student runs beside it, so agreement can be logged.
   - **canary**: a fixed share of requests try the student first.
   - **full**: every request tries the student first.

   A student answer the checker rejects is never served; the big model answers instead.
   In canary and full mode a **safety switch** watches the student's last 20 answers. If fewer than 75% pass the checker, the big model takes over everything and an alert is logged. Only a person can turn the student back on.
8. **Website.** A landing page, and the result on real data at `/results`. A hosted app, where a team sends its own calls, sits behind its login.

### Learning from real traffic

An example accounts-payable agent, built with LangGraph, sends its model calls through the router and records every step with OpenTelemetry. One command then closes the loop:

```bash
uv run swapdown improve
```

1. **Find.** Run the current student on the agent's invoices, group the answers the checker rejects, and have the teacher name each group. Half of each group becomes a new test. The other half may be learned from.
2. **Train.** On a rented GPU, the teacher answers the agent's invoices, and a new student trains on the answers that pass the checker. No invoice in any test is ever trained on.
3. **Judge.** The new student must beat the current one on the exam and on every test ever made, and clear the go-live bar on today's exam and every frozen past exam.
4. **Propose.** If it passes, open a pull request with the scores. Nothing changes until a person merges it.

If your connection drops during training, the GPU run still finishes. `swapdown improve --start-at collect` picks up its results without paying again.

Training data comes only from the Apache-2.0 teacher. Gemini's outputs are never used for training: its API terms bar using it to build competing models.

## Quickstart

You need [uv](https://docs.astral.sh/uv/) and [Ollama](https://ollama.com).

```bash
git clone https://github.com/Avaya02/swapdown && cd swapdown && uv sync
ollama pull qwen3.5:9b-q4_K_M
uv run swapdown generate --count 200
uv run swapdown teach --limit 50
uv run swapdown check
```

`check` prints how many of the teacher's answers the checker accepted, and how many were actually right.

The rest of the pipeline:

| Command | What it does |
| --- | --- |
| `swapdown curate` | Builds train and validation sets from checked teacher answers |
| `swapdown train` | LoRA training; GPU only (`scripts/modal_run.py`) |
| `swapdown eval --model student` | Scores a model on held-out layouts |
| `swapdown report` | Prints the report card and the go-live verdict |
| `swapdown serve --mode shadow` | Starts the router and the demo API on port 8000 |
| `swapdown replay --requests 1000` | Sends fresh invoices through the router and records agreement and fallback |
| `swapdown import my-logs.jsonl` | Adds calls from your own logs |
| `swapdown scan` | Ranks an agent's steps by cost and by whether a small model could take them over |
| `swapdown review --count 100` | A person confirms or corrects real answers, which become the exam |
| `swapdown agent --count 20` | Runs the example agent on fresh invoices, through the router |
| `swapdown ingest` | Turns the agent's OpenTelemetry spans into traces |
| `swapdown mine` | Finds and names failure clusters, and saves each as an eval set |
| `swapdown eval --model student --set all` | Scores a model on every saved eval set |
| `swapdown freeze-exam exam-v1` | Keeps today's exam as an eval set before the held-out layouts change |
| `swapdown gate --candidate student-v2` | Decides whether a new student may replace the current one |
| `swapdown improve` | The whole loop: find failures, retrain on Modal, judge, open a pull request |
| `swapdown serve --clear-alert` | Lets the student answer again after the safety switch turned it off |
| `swapdown demo-export` | Saves what the demo API serves: samples, past runs and the server settings |

Models, paths, thresholds and the go-live bar live in `swapdown.toml`. Secrets go in `.env` (copy `.env.example`); only `GEMINI_API_KEY` is needed, and only for the Gemini rows.

### Point an agent at the router

The router speaks the OpenAI chat API, so an existing client switches over by changing its base URL:

```python
from openai import OpenAI

client = OpenAI(base_url="http://localhost:8000/v1", api_key="unused")
reply = client.chat.completions.create(
    model="swapdown",
    messages=[
        {"role": "user", "content": "Extract the fields from this invoice:\n\n" + invoice_text}
    ],
)
```

Send your whole agent through it, not only the step you want to replace:

| The call | What the router does |
| --- | --- |
| The trained step: one question with the job's exact prompt, no tools | Routes it by mode, checks the answer, and adds an `swapdown` object to the reply: who answered, whether it fell back, which fields failed, and the cost |
| Anything else: other prompts, tools, images, longer conversations | Passes it to the big model unchanged, apart from the model name, and passes the reply back. The student never sees it, and it never counts towards the safety switch |

Both can be streamed. The trained step's answer arrives in one piece, because the checker must see all of it before it is served.

Every live question and answer is saved to `data/calls.jsonl`, so you can learn from it later. Set `save_calls = false` in `swapdown.toml` if your calls hold personal data you may not keep.

If your big model is Gemini, note that it ends a streamed tool call with `finish_reason: "stop"`, not `"tool_calls"`. The router does not change that.

## Find the step worth replacing

Send your agent's calls through the router, or import its log, then ask which step to start with:

```bash
uv run swapdown scan
```

`scan` groups the calls into steps by the name in your log, or else by their instructions, adds up what each one costs, and gives a verdict:

| Verdict | What the step's answers look like |
| --- | --- |
| good fit | Every value is copied from the input or picked from a short list, so rules can check it |
| maybe | At least half of the fields are like that, and the rest are free text |
| keep the big model | Mostly free text, a choice of tools, or a continuing conversation |
| too few calls | Fewer than 10, so there is no pattern to see |
| has a student | The trained step, when the student is already answering it |

It uses fixed rules and calls no model, so it is free and gives the same answer every time. It is a guess from the log: it says what is worth trying, and only an eval on confirmed answers proves it.

The example agent has three model steps to try it on: reading the invoice, filing it under an expense category, and writing the reviewer a note.

To set this up in your own agent, paste [the setup prompt](web/public/setup-prompt.txt) into Claude Code, Cursor or Codex. It adds a small logger that is off by default, then runs the scan on your machine.

To import a whole agent's log, give each line the `messages` it sent, in the OpenAI format, plus the `output`. Add `tools` if the call offered any, `cost_usd` if you know it, and `step` to name the step yourself. Without a cost, the call is priced as if your big model had answered.

## Bring your own logs

Real calls have no answer key, so a person confirms a small sample, and that sample becomes the exam.

```bash
uv run swapdown import my-logs.jsonl       # or collect calls with: swapdown serve
uv run swapdown review --count 100         # confirm or correct answers: your exam
uv run swapdown teach --source calls       # the teacher answers the rest
uv run swapdown check && uv run swapdown curate
uv run swapdown eval --model student --set real/reviewed
```

`curate` writes the training set for `swapdown train`. No confirmed call is ever trained on, and no call that was trained on is ever offered for review.

A log of one step is JSONL, one call per line. Only `input` is required. `output` may be text or JSON, and unknown keys are ignored:

```json
{"input": "TAX INVOICE\nInvoice No.: INV/2026-27/0042\n…", "output": {"invoice_number": "INV/2026-27/0042"}, "model": "your-big-model"}
```

Later, `swapdown improve --source calls` finds what the student gets wrong on real calls. `swapdown review --failed` then has a person confirm up to half of those as tests, and the rest are left to learn from.

- **No generator for your job?** Set `exam_set = "real/reviewed"` in `swapdown.toml`, and the confirmed calls become the exam for `eval`, `report` and `gate`.
- **Confirm at least 100.** The go-live bar refuses a smaller exam (`min_exam_size`): a perfect score on six calls proves nothing.
- **Try not to skip the hard ones.** Skipping makes every score look better than it is.
- **Reviewers start from the logged answer**, so a mistake they miss counts as right.

Internally every call is kept in one format, a trace, which is also what `teach` and `eval` write:

```json
{
  "trace_id": "9f1c…",
  "created_at": "2026-12-13T16:42:10Z",
  "model": "qwen-9b",
  "input": "TAX INVOICE\nInvoice No.: INV/2026-27/0042\n…",
  "output": "{\"invoice_number\": \"INV/2026-27/0042\", …}",
  "latency_ms": 2140,
  "input_tokens": 1180,
  "output_tokens": 412,
  "cost_usd": 0.0,
  "metadata": {"invoice_id": "inv-00042", "layout_id": "L03"}
}
```

**Before training on another provider's outputs, check its terms.** Several, including Gemini's, forbid using outputs to build competing models. Swapdown trains only on the teacher's answers, never on the ones in your logs.

## Add your own job

Nothing outside `src/swapdown/jobs/` knows what an invoice is. A job is one folder that fills in one `Job` object:

| You write | In the example job |
| --- | --- |
| The answer's shape, as a Pydantic model | [`schema.py`](src/swapdown/jobs/gst_invoice/schema.py) |
| The prompt | [`prompt.py`](src/swapdown/jobs/gst_invoice/prompt.py) |
| Rules that check an answer without knowing the right one | [`checker.py`](src/swapdown/jobs/gst_invoice/checker.py) |
| Optional: a generator of synthetic examples, and a rules-only baseline | [`generator.py`](src/swapdown/jobs/gst_invoice/generator.py), [`regex_baseline.py`](src/swapdown/jobs/gst_invoice/regex_baseline.py) |

Then point `job` in `swapdown.toml` at the folder. To keep a job private, put its folder anywhere outside this repo and set `job_dir` to where it is.

If rules cannot tell whether an answer is right, as with sentiment, set `second_teacher` too. `curate` then keeps only the answers both teachers agree on. A model on OpenRouter or another hosted service needs `api_key_env`, the name of its key in `.env`.

[`tests/jobs/test_base.py`](tests/jobs/test_base.py) runs a second job, sorting support tickets, through checking, scoring, curation and the router's checks. A private second job, brand sentiment on real AI answers, has since been trained: see [the result on real data](#result-on-real-data).

It fits jobs with a structured answer that rules can check. It does not fit open-ended writing. You also need an exam: real examples with answers a person has confirmed, which `swapdown review` collects.

## Full report card

150 held-out invoices (layouts L10, L11, L13). Local models ran with Ollama on a rented GPU, and Gemini over the network from a laptop, so the latencies are not a fair race. Local models cost nothing per call, but the server they run on is not free.

| Model | Field accuracy | Fully right | Checker pass | Checker precision | Mean latency | Cost / 1k |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Rules only (regex) | 50.6% | 0.0% | 0.0% | n/a | 0 ms | $0.00 |
| Student before training (Qwen3.5-2B, Q8_0) | 95.4% | 60.0% | 60.0% | 100.0% | 5,893 ms | $0.00 |
| Student v2, turned away | 98.9% | 88.0% | 88.0% | 100.0% | 3,073 ms | $0.00 |
| Student v1 | 99.1% | 90.0% | 90.0% | 100.0% | 4,852 ms | $0.00 |
| Student v4, turned away | 99.4% | 93.3% | 93.3% | 100.0% | 3,708 ms | $0.00 |
| Teacher (Qwen3.5-9B) | 99.4% | 93.3% | 93.3% | 100.0% | 7,787 ms | $0.00 |
| Big model (Gemini 3.1 Flash-Lite) | 99.3% | 99.3% | 99.3% | 100.0% | 1,445 ms | $1.08 |
| **Student v3** | **99.9%** | **99.3%** | **99.3%** | **100.0%** | **3,723 ms** | **$0.00** |

Accuracy by field:

| Field | Regex | Base 2B | Student v1 | Student v3 | Teacher 9B | Gemini |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| invoice_number | 0.0% | 99.3% | 96.7% | 99.3% | 100.0% | 99.3% |
| invoice_date | 66.7% | 100.0% | 100.0% | 100.0% | 100.0% | 99.3% |
| seller_gstin | 70.0% | 100.0% | 100.0% | 100.0% | 100.0% | 99.3% |
| buyer_gstin | 70.0% | 92.0% | 98.0% | 100.0% | 100.0% | 99.3% |
| place_of_supply | 65.3% | 100.0% | 100.0% | 100.0% | 98.7% | 99.3% |
| line_items | 0.0% | 80.7% | 95.3% | 100.0% | 94.7% | 99.3% |
| taxable_total | 33.3% | 94.7% | 100.0% | 100.0% | 100.0% | 99.3% |
| cgst | 84.7% | 84.0% | 100.0% | 100.0% | 100.0% | 99.3% |
| sgst | 84.7% | 98.7% | 100.0% | 100.0% | 100.0% | 99.3% |
| igst | 82.0% | 100.0% | 100.0% | 100.0% | 100.0% | 99.3% |
| grand_total | 0.0% | 100.0% | 100.0% | 100.0% | 100.0% | 99.3% |

Gemini's one miss was a single reply that was not valid JSON (a trailing comma), so every field of that invoice counts as wrong. Every model is held to the same rule.

Go-live bar for student v3, from `swapdown.toml`:

| Check | Measured | Needs |
| --- | ---: | ---: |
| Checker pass rate, today's exam | 99.3% | 75% |
| Checker precision, today's exam | 100.0% | 95% |
| Checker pass rate, first exam | 99.3% | 75% |
| Checker precision, first exam | 99.3% | 95% |

`swapdown serve --mode full` refuses to start until the latest report card says the student cleared the bar.

## Limits and what is synthetic

- **Every invoice is synthetic.** They are generated by code, with made-up businesses and random GSTINs that only follow the format rules. Any match with a real business is chance. No real invoice was used anywhere.
- Text only: no PDFs, scans or images.
- The layouts are far fewer than real-world variety. Held-out layouts measure how the student copes with unseen formats, but one generator wrote them all, from the same lists of products and names.
- The checker cannot catch every wrong answer. On the first exam it accepted one answer from student v3 that had a wrong field.
- The rule that item names must be printed in full was written after seeing exam mistakes, so 100% precision on today's exam is not a blind result.
- **The go-live bar was written after the first training run, not before as planned.** The thresholds are reasonable, but they were not fixed blind.
- **Student v3 cannot read wholesale-discount invoices.** It failed 66 of 80, and one of one in a batch-and-expiry style. The checker rejected those answers, so they cost a Gemini call, not a wrong invoice.
- **No student has been trained on imported or saved calls yet.** The steps up to the training set have run on synthetic invoices standing in for a company's log. The GPU step has not.
- `scan` judges a step only by the shape of its answers. It cannot tell whether a small model would get them right, or whether a picked category is the correct one.
- Real calls carry no layout label unless the log gives one, so an exam made from them tests familiar styles, not new ones.
- Retraining can undo an earlier fix, as v4 did. Each student was trained once, so small differences between versions may be chance.
- `improve` has not opened a real pull request yet, because v4 lost. That step has only run in tests.
- Failure mining can split one problem into several groups: the discount failures became seven groups with near-identical names.

## Deploy

`swapdown demo-export` writes everything the demo API serves to `demo-data/`, including its settings. The public server runs only the student, never the big model. The scan is included only when every saved call came from the example agent, so nothing from your own calls is published.

- **API:** `docker-compose.yml` starts the API and Ollama, and downloads the student from Hugging Face the first time. In Coolify, create a Docker Compose resource from this repo and give the `api` service a domain on port 8000. It needs no GPU and about 4 GB of free memory.
- **Web:** deploy `web/` to Vercel. The public pages need no API and no settings.

## Credits

Inspired by Agnost AI (YC S26). Built with Qwen3.5 (Apache-2.0), Unsloth, Ollama, FastAPI and Next.js.

## License

Apache-2.0. See [LICENSE](LICENSE).
