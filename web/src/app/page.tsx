import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Zilla_Slab } from "next/font/google";
import Link from "next/link";
import { setupPrompt } from "@/components/app/sendExamples";
import { Hero } from "@/components/home/Hero";
import { HomeFooter } from "@/components/home/HomeFooter";
import { HowItWorks } from "@/components/home/HowItWorks";
import { UNDERLINED } from "@/components/home/parts";
import type { PromptChoice } from "@/components/home/PromptBox";
import { RealResult } from "@/components/home/RealResult";
import { Start } from "@/components/home/Start";
import { PROMPT_FILE, RECEIVE_URL } from "@/lib/setupPrompt";

const zillaSlab = Zilla_Slab({ variable: "--font-zilla", weight: "700", subsets: ["latin"] });

const SEND: PromptChoice = {
  name: "Send us your calls",
  prompt: setupPrompt(RECEIVE_URL),
  note: (
    <>
      Paste it into Claude Code, Codex or Cursor. It needs a free key:{" "}
      <Link href="/signup" className={UNDERLINED}>
        sign up
      </Link>
      .
    </>
  ),
};

// Read once, when the site is built. The file has a line break every 100 characters, so those lines are joined.
const KIT_PROMPT = readFileSync(join(process.cwd(), "public", PROMPT_FILE), "utf8")
  .replace(/(?<=^- .{70,})\n {2}(?=\S)/gm, " ")
  .replace(/(?<=^.{80,})\n(?=[^\s-])/gm, " ");

const KEEP: PromptChoice = {
  name: "Keep them on your machine",
  prompt: KIT_PROMPT,
  note: "Paste it into Claude Code, Codex or Cursor. It needs no account.",
};

export default function Home() {
  // A site built without the app has nowhere to send calls to.
  const hasApp = Boolean(process.env.SWAPDOWN_APP_API_URL);
  const choices = hasApp ? [SEND, KEEP] : [KEEP];
  return (
    <div className={`${zillaSlab.variable} [--u:2px] min-[360px]:[--u:2.5px] min-[460px]:[--u:3px] xl:[--u:4px]`}>
      <main>
        <Hero prompt={choices[0].prompt} hasApp={hasApp} />
        <HowItWorks />
        <RealResult />
        <Start choices={choices} hasApp={hasApp} />
      </main>
      <HomeFooter hasApp={hasApp} />
    </div>
  );
}
