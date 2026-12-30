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
  return `// Not awaited: your user never waits for the copy.
fetch("${address}", {
  method: "POST",
  headers: {
    authorization: \`Bearer \${process.env.SWAPDOWN_KEY}\`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    trace_id: reply.id,
    step: "Sort tickets",
    model: reply.model,
    messages,
    output: reply.choices[0].message.content,
  }),
}).catch(() => {});`;
}
