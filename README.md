# Swapdown

**Find out if a cheaper model can do your big model's job, and switch only when tests say it can.**

[Website](https://swapdown.avayasharma.com) · [Result on real data](https://swapdown.avayasharma.com/results) · [Guide](docs/guide.md)

Many apps pay a big model to do one small job, thousands of times a day. Swapdown tests cheaper models on that job, using your app's own calls, and gives one of three answers:

- **Switch now:** a cheaper model is already good enough.
- **Train one:** a small model trained on this job would be good enough, and cheaper to run.
- **Stay:** keep the big model.

## Result on real data

A real product uses a big model to read what AI assistants say about a brand. We trained a small open model on 1,376 examples of that job and tested it on 173 new ones.

| Model | Score |
| --- | ---: |
| Small model (4B), before training | 54.0% |
| **Small model (4B), after training** | **86.8%** |
| The big model in use today | 87.1% |

The two are about level: the true gap is between 5.6 points behind and 4.8 points ahead. Claude wrote the answer key, and no person has checked all of it. We have not measured what the small model costs to run.

## Two ways to use it

**The hosted app.** [Sign up](https://swapdown.avayasharma.com/signup), paste the setup prompt into your coding agent, and your app sends us copies of its calls. We never sit between your app and its model. Comparing models there is by invitation for now.

**The open-source kit.** Run everything yourself, from finding the job to training a model and switching traffic over:

1. **Find** the job worth moving, from your app's logs.
2. **Train** a small model on answers from an open teacher model.
3. **Test** it on examples it has never seen.
4. **Switch** traffic over slowly. Every answer is checked, and the big model steps in when a check fails.

## Try the kit

You need [uv](https://docs.astral.sh/uv/) and [Ollama](https://ollama.com). The example job turns made-up Indian GST invoices into JSON.

```bash
git clone https://github.com/Avaya02/swapdown && cd swapdown && uv sync
ollama pull qwen3.5:9b-q4_K_M
uv run swapdown generate --count 200   # write made-up invoices
uv run swapdown teach --limit 50       # the teacher model reads 50 of them
uv run swapdown check                  # see how many answers pass the checks
```

To use [your own logs](docs/guide.md#bring-your-own-logs) or [add your own job](docs/guide.md#add-your-own-job), see the guide. It also has every command and the [full results](docs/guide.md#full-report-card).

## Limits

- It works for jobs with a clear right answer, such as sorting, labelling or pulling out fields. It does not fit open-ended writing.
- Text only: no PDFs or images.
- Training needs a GPU. You can rent one.

## License

Apache-2.0. See [LICENSE](LICENSE).
