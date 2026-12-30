// Reads what a model was sent, or what it answered, when it was saved as a conversation.

type ToolCall = { name: string; arguments: string };
export type Message = { role: string; content: string; toolCalls: ToolCall[] };

type Raw = Record<string, unknown>;
const isObject = (value: unknown): value is Raw => typeof value === "object" && value !== null && !Array.isArray(value);
const asText = (value: unknown) => (typeof value === "string" ? value : value == null ? "" : JSON.stringify(value));

/** The messages in a saved text, or null when it is an ordinary text or some other JSON. */
export function readMessages(text: string): Message[] | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null;
  }
  const rows = Array.isArray(value) ? value : [value];
  const areMessages = rows.length > 0 && rows.every((row) => isObject(row) && typeof row.role === "string" && ("content" in row || "tool_calls" in row));
  return areMessages ? rows.map(readMessage) : null;
}

function readMessage(row: Raw): Message {
  const calls = Array.isArray(row.tool_calls) ? row.tool_calls.filter(isObject) : [];
  return { role: String(row.role), content: asText(row.content), toolCalls: calls.map(readToolCall) };
}

/** A tool call as the app's server keeps it, or as an OpenAI-style API returns it. */
function readToolCall(call: Raw): ToolCall {
  const source = isObject(call.function) ? call.function : call;
  return { name: asText(source.name), arguments: asText(source.arguments) };
}

/**
 * What this call read that the one before it had not. An agent sends the whole conversation again
 * each time, so without this every step would repeat the last. seen counts the messages left out.
 */
export function newMessages(input: string, before: { input: string; output: string } | null): { messages: Message[] | null; seen: number } {
  const messages = readMessages(input);
  const earlier = before && readMessages(before.input);
  if (!messages || !earlier) return { messages, seen: 0 };
  const isContinued = earlier.length < messages.length && earlier.every((message, index) => JSON.stringify(message) === JSON.stringify(messages[index]));
  if (!isContinued) return { messages, seen: 0 };
  // The first new message is the answer of the step before, which is already shown there.
  const seen = earlier.length + (messages[earlier.length].role === "assistant" ? 1 : 0);
  return { messages: messages.slice(seen), seen };
}
