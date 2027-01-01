// What the Connect page shows for sending a copy of a call.

export function curlExample(address: string): string {
  return `curl ${address} \\
  -H "Authorization: Bearer $SWAPDOWN_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "step": "Sort tickets",
    "model": "my-big-model",
    "input": "I was charged twice",
    "output": "billing",
    "latency_ms": 900
  }'`;
}

export function typescriptExample(address: string): string {
  return `// swapdown.ts: sends a copy of one LLM call. Without SWAPDOWN_KEY it does nothing.
type LlmCall = {
  run_id?: string;
  step: string;
  model: string;
  messages: unknown[];
  output: unknown;
  created_at: string;
  latency_ms?: number;
  input_tokens?: number;
  output_tokens?: number;
};

export async function sendToSwapdown(call: LlmCall): Promise<void> {
  const key = process.env.SWAPDOWN_KEY;
  if (!key) return;
  try {
    await fetch("${address}", {
      method: "POST",
      headers: { authorization: \`Bearer \${key}\`, "content-type": "application/json" },
      body: JSON.stringify(call),
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    // A lost copy must never break the app.
  }
}

// After the model has answered. No await, so nobody waits for the copy.
void sendToSwapdown({
  step: "Sort tickets",
  model: reply.model,
  messages,
  output: reply.choices[0].message.content,
  created_at: startedAt.toISOString(),
  latency_ms: Date.now() - startedAt.getTime(),
  input_tokens: reply.usage?.prompt_tokens,
  output_tokens: reply.usage?.completion_tokens,
});`;
}

export function pythonExample(address: string): string {
  return `# swapdown.py: sends a copy of one LLM call. Without SWAPDOWN_KEY it does nothing.
import json
import os
import threading
import urllib.request


def send_to_swapdown(call: dict) -> None:
    """Send the copy in the background, so nobody waits for it."""
    key = os.environ.get("SWAPDOWN_KEY")
    if key:
        threading.Thread(target=_send, args=(key, call), daemon=True).start()


def _send(key: str, call: dict) -> None:
    try:
        request = urllib.request.Request(
            "${address}",
            data=json.dumps(call).encode(),
            headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        )
        urllib.request.urlopen(request, timeout=60).close()
    except Exception:
        pass  # A lost copy must never break the app.


# After the model has answered.
send_to_swapdown({
    "step": "Sort tickets",
    "model": reply.model,
    "messages": messages,
    "output": reply.choices[0].message.content,
    "created_at": started_at.isoformat(),  # with a time zone
    "latency_ms": latency_ms,
    "input_tokens": reply.usage.prompt_tokens,
    "output_tokens": reply.usage.completion_tokens,
})`;
}

/** For the user's own coding agent. It names the key's variable, and never holds the key. */
export function setupPrompt(address: string): string {
  return `Connect this project to Swapdown.

Swapdown keeps a copy of the LLM calls an app makes and tests whether a cheaper model could do the same job. The app must keep calling its own model exactly as it does now. Only a copy is sent, after the answer is back.

STEP 1. LOOK FIRST, CHANGE NOTHING
Find every place in this project that calls an LLM. List them for me: the file, the model, and a short name for the job it does, such as "Sort tickets". Say which ones run many times with the same instructions, because those are worth sending. Point out any that read personal or secret data. Then ask me which ones to connect, and wait for my answer.

STEP 2. ADD IT
- Write one small helper file in this project's own language and style. Add no dependency.
- It sends POST ${address} with the headers "Authorization: Bearer <key>" and "Content-Type: application/json".
- It reads the key from the environment variable SWAPDOWN_KEY, on the server only. Never put the key in browser code, in the repository or in a log. When the variable is not set, the helper does nothing: that is the off switch. Add the name, without a value, to the example environment file if there is one. Tell me where to set it, and don't ask me to paste it here.
- Call the helper only after the model has answered. For a streamed answer, call it once the stream has ended, with the whole text.
- The app must never wait for the copy and never fail because of it. Catch every error, give up after 60 seconds, and don't send again. On a serverless host, use its own way to finish work after the response, such as after() in Next.js or waitUntil().
- Send nothing while tests run.

THE BODY, AS JSON
- step: the job's short name. Always the same text for the same job.
- model: the model that answered.
- messages: what the model was sent, as OpenAI-style messages: a list of {role, content}, where an answer that called tools also has tool_calls: [{function: {name, arguments}}], with arguments as JSON text, and a tool's result is {role: "tool", content}. Convert to this shape if the project uses another one. Leave out images and files.
- output: the answer's text. If the model called tools, send its whole message as {role: "assistant", content, tool_calls} in the same shape.
- run_id: only for an agent or a chain that makes several calls for one request. Make one random UUID when the request starts, and send it with each of its calls.
- created_at: when the call started, in ISO 8601 with a time zone.
- latency_ms, input_tokens, output_tokens, cost_usd: only those the project really knows. Leave out the others. Never send 0 for something nobody measured.

THE HELPER IN TYPESCRIPT, AS AN EXAMPLE
${typescriptExample(address)}

STEP 3. SHOW ME
Show me the whole change and explain it in plain words. Don't commit or deploy it. Then tell me how to make one real call, so I can see it arrive on Swapdown's Connect page.`;
}
