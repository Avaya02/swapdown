import { tidyJson } from "@/lib/app";
import type { Message } from "@/lib/messages";
import { Card } from "./parts";

const ROLES: Record<string, string> = {
  system: "Instructions",
  developer: "Instructions",
  user: "User",
  assistant: "Model",
  tool: "Tool result",
};

type MessagesCardProps = { title: string; messages: Message[]; note?: string };

/** A conversation, one message under the other, with the tools the model called. */
export function MessagesCard({ title, messages, note }: MessagesCardProps) {
  return (
    <Card title={title} note={note} flush>
      <ol tabIndex={0} aria-label={title} className="max-h-[70dvh] divide-y divide-white/[0.07] overflow-auto">
        {messages.map((message, index) => (
          <li key={index} className="px-5 py-4 text-[14px] leading-6">
            <p className="text-[13px] text-text/60">{ROLES[message.role] ?? message.role}</p>
            {message.content && <p className="mt-1 break-words whitespace-pre-wrap text-text/85">{message.content}</p>}
            {message.toolCalls.map((call, place) => (
              <div key={place} className="mt-2 rounded-lg border border-white/10 bg-bg px-3 py-2.5">
                <p>
                  <span className="text-text/60">Calls </span>
                  <span className="font-mono text-[13px]">{call.name}</span>
                </p>
                {call.arguments && (
                  <pre className="mt-1.5 font-mono text-[12px] leading-5 break-words whitespace-pre-wrap text-text/75">{tidyJson(call.arguments)}</pre>
                )}
              </div>
            ))}
          </li>
        ))}
      </ol>
    </Card>
  );
}
