#!/usr/bin/env bash
# The whole GPU session: label, check, curate, score the baselines, train, export, score the student.
# Run from the repo root after pod_setup.sh: nohup bash scripts/pod_run.sh > run.log 2>&1 &
set -euo pipefail
export PATH="$HOME/.local/bin:$PATH"
COUNT="${COUNT:-2000}"
WORKERS="${WORKERS:-8}"
# Where training writes, from swapdown.toml: runs/student-v2, for example.
OUTPUT_DIR="$(uv run python -c 'from swapdown.config import load_config; print(load_config().training.output_dir)')"

uv run swapdown generate --count "$COUNT"
uv run swapdown teach --workers "$WORKERS" --yes
uv run swapdown check
uv run swapdown curate

# Score everything that does not need the student first, so a training failure still leaves a report.
for model in qwen-9b regex qwen-2b; do
  uv run swapdown eval --model "$model" --workers "$WORKERS" --yes
done
uv run swapdown report

# Free the GPU from both Ollama models before training.
ollama stop qwen3.5:9b-q4_K_M || true
ollama stop qwen3.5-2b-q8 || true
.venv-train/bin/python -m swapdown.train.lora

GGUF="$(find "$OUTPUT_DIR" -iname '*q8_0*.gguf' ! -iname '*mmproj*' -print -quit)"
if [ -z "$GGUF" ]; then
  GGUF="$(find "$OUTPUT_DIR" -iname '*.gguf' ! -iname '*mmproj*' -print -quit)"
fi
if [ -z "$GGUF" ]; then
  echo "Training finished, but no GGUF file was found under $OUTPUT_DIR." >&2
  exit 1
fi

bash scripts/ollama_import.sh swapdown-student "$GGUF"

# One tiny request first, so an export problem shows up before a long eval.
if ! curl -sf http://localhost:11434/v1/chat/completions \
  -d '{"model": "swapdown-student", "messages": [{"role": "user", "content": "Say OK"}],
       "max_tokens": 5, "reasoning_effort": "none"}' > /dev/null; then
  echo "Ollama could not run the trained model at $GGUF. Baseline scores are saved." >&2
  exit 1
fi

uv run swapdown eval --model student --workers "$WORKERS" --yes
uv run swapdown report

# Everything the Mac needs for the demo, except the large model file.
tar -czf results.tar.gz --exclude='runs/*/checkpoints' --exclude='runs/*/gguf*' \
  --exclude='*.gguf' data runs
echo "Done. Download results.tar.gz and $GGUF to your Mac, then terminate the pod."
