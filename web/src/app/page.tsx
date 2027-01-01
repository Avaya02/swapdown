import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Zilla_Slab } from "next/font/google";
import Link from "next/link";
import { setupPrompt } from "@/components/app/sendExamples";
import { Hero } from "@/components/home/Hero";
import { HomeFooter } from "@/components/home/HomeFooter";
import { type Scene, SceneSection, UNDERLINED } from "@/components/home/parts";
import type { PromptChoice } from "@/components/home/PromptBox";
import { RealResult } from "@/components/home/RealResult";
import { answerScene, copyScene, examScene, markScene } from "@/components/home/scenes";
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

const STEPS: Scene[] = [
  {
    title: "Your app sends a copy",
    text: "It keeps calling its own model exactly as it does now. We get a copy after each answer, so your app never waits for us.",
    picture: copyScene(),
    label: "An app sends a letter to a big robot, and a copy of it drops into a tray with the Swapdown logo.",
  },
  {
    title: "Cheaper models take the test",
    text: "Each one gets the same questions: up to 120 of your real calls, with the names and contact details we find taken out.",
    picture: examScene(),
    label: "Five small robots, each holding the same letter.",
  },
  {
    title: "The answers are marked blind",
    text: "Another model marks every answer without knowing who wrote it. You can read them all, side by side.",
    picture: markScene(),
    label: "A robot with a blindfold and a pencil, next to three marked papers: two right, one wrong.",
  },
];

const ANSWERS: Scene[] = [
  {
    title: "Switch now",
    text: "A cheaper model you can use today keeps up with your big one.",
    picture: answerScene("switch"),
    label: "Level scales. The small robot holds the letter.",
  },
  {
    title: "Train one",
    text: "Nothing ready-made keeps up, but your bill is big enough to train a small model of your own.",
    picture: answerScene("train"),
    label: "Level scales. The small robot wears a graduation cap, and the letter stands next to it.",
  },
  {
    title: "Stay",
    text: "The big model is worth its price on this job, and we say so.",
    picture: answerScene("stay"),
    label: "Scales that tip towards the big robot. It keeps the letter.",
  },
];

export default function Home() {
  // A site built without the app has nowhere to send calls to.
  const hasApp = Boolean(process.env.SWAPDOWN_APP_API_URL);
  const choices = hasApp ? [SEND, KEEP] : [KEEP];
  return (
    <div className={`${zillaSlab.variable} [--u:2px] min-[360px]:[--u:2.5px] min-[420px]:[--u:3px] xl:[--u:4px]`}>
      <main>
        <Hero choices={choices} hasApp={hasApp} />
        <SceneSection
          ground="on-cream"
          title="Weighed on your own calls"
          text="A public benchmark can’t tell you whether a cheaper model can do your job. Your own calls can."
          scenes={STEPS}
        />
        <SceneSection
          ground="on-plum"
          title="Then you get one answer"
          text="One for each job, with the scores and the monthly cost behind it. Under 100 questions, you see the scores but no answer."
          scenes={ANSWERS}
        />
        <RealResult />
        <Start choices={choices} hasApp={hasApp} />
      </main>
      <HomeFooter hasApp={hasApp} />
    </div>
  );
}
