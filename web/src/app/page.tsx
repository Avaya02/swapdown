import { readFileSync } from "node:fs";
import { join } from "node:path";
import Link from "next/link";
import type { ReactNode } from "react";
import { CopyPrompt } from "@/components/CopyPrompt";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { RouteDiagram } from "@/components/RouteDiagram";
import { REPO_URL, SiteHeader } from "@/components/SiteHeader";
import { SwapDemo } from "@/components/SwapDemo";
import { PROMPT_FILE } from "@/lib/setupPrompt";

// Read once, when the site is built. The same file is served at /setup-prompt.txt.
const SETUP_PROMPT = readFileSync(join(process.cwd(), "public", PROMPT_FILE), "utf8");

// The file has a line break every 100 characters. The preview wraps by itself, so it joins those lines.
const PROMPT_PREVIEW = SETUP_PROMPT.replace(/(?<=^- .{70,})\n {2}(?=\S)/gm, " ").replace(/(?<=^.{80,})\n(?=[^\s-])/gm, " ");

const STEPS = [
  {
    title: "Find",
    text: "Log your app's model calls and scan them. You see which step costs the most, and whether a small model could do it.",
    command: "swapdown scan",
  },
  {
    title: "Train",
    text: "An open teacher model answers your real inputs. Only the answers that pass your checks become training data.",
    command: "swapdown train",
  },
  {
    title: "Test",
    text: "The small model sits an exam it has never seen, next to the big one. You set the score it has to reach.",
    command: "swapdown eval",
  },
  {
    title: "Switch",
    text: "It starts by answering in the background, where nobody sees it. Then it takes a share of the traffic, and then all of it.",
    command: "swapdown serve",
  },
];

// The first job's four students, as the gate judged them.
const VERSIONS = [
  { name: "Version 1", story: "The first one we trained.", outcome: "Starting point" },
  { name: "Version 2", story: "Fixed old mistakes, but did worse on the main exam.", outcome: "Turned away" },
  { name: "Version 3", story: "Beat version 1 on every test.", outcome: "Took over" },
  { name: "Version 4", story: "Learned something new, but an old mistake came back.", outcome: "Turned away" },
];

export default function Home() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="relative mx-2 overflow-hidden rounded-[28px] px-6 pt-20 pb-72 sm:mx-3 sm:pt-24 sm:pb-80">
          <HeroBackdrop />
          <div className="relative mx-auto max-w-4xl text-center">
            <h1 className="text-[44px] leading-[1.02] font-medium tracking-[-0.035em] text-balance text-white sm:text-[76px]">
              Swap the big model for a small one
            </h1>
            <p className="mx-auto mt-6 max-w-xl text-[17px] leading-7 text-pretty text-white/80 sm:text-[19px] sm:leading-8">
              Swapdown trains a small open model to do one job your app pays a big model for, and proves it can before
              anything switches.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
              <CopyPrompt prompt={SETUP_PROMPT} look="solid" />
              <a
                href="#how"
                className="rounded-full border border-white/30 px-7 py-3.5 text-[16px] font-medium text-white transition-colors hover:border-white/60"
              >
                How it works
              </a>
            </div>
          </div>
        </section>

        <section aria-label="An example" className="relative mx-auto -mt-52 max-w-6xl px-4 sm:-mt-56 sm:px-8">
          <SwapDemo />
        </section>

        <Section id="how" title="How a job changes hands">
          <ol className="mt-12 border-t border-white/10">
            {STEPS.map((step) => (
              <li
                key={step.title}
                className="grid gap-x-12 gap-y-3 border-b border-white/10 py-8 md:grid-cols-[14rem_1fr_auto] md:items-baseline"
              >
                <h3 className="text-[26px] leading-8 font-medium tracking-[-0.02em]">{step.title}</h3>
                <p className="max-w-xl text-[17px] leading-7 text-pretty text-text/65">{step.text}</p>
                <code className="font-mono text-[14px] text-text/65 md:min-w-[9rem] md:text-right">{step.command}</code>
              </li>
            ))}
          </ol>
        </Section>

        <Section
          title="When an answer fails, the big model steps in"
          text="Your app only changes the address it calls. If too many recent answers fail, the small model is switched off, and only a person can turn it back on."
        >
          <div className="mt-14">
            <RouteDiagram />
          </div>
        </Section>

        <section className="mx-auto grid max-w-6xl gap-x-20 gap-y-12 px-5 pt-32 sm:px-8 sm:pt-44 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionTitle>A new version has to earn its place</SectionTitle>
            <p className="mt-5 max-w-md text-[17px] leading-7 text-pretty text-text/65">
              Mistakes become tests. A retrained model must beat the current one on every test so far, or it never goes
              live. This happened on our first job, which runs on synthetic data.
            </p>
            <Link
              href="/console#models"
              className="mt-8 inline-block rounded-full border border-white/20 px-6 py-3 text-[15px] font-medium transition-colors hover:border-white/45"
            >
              See every decision
            </Link>
          </div>
          <ol className="border-t border-white/10">
            {VERSIONS.map((version) => {
              const tookOver = version.outcome === "Took over";
              return (
                <li key={version.name} className="flex items-center justify-between gap-6 border-b border-white/10 py-5">
                  <div>
                    <h3 className={`text-[17px] font-medium ${tookOver ? "text-text" : "text-text/75"}`}>{version.name}</h3>
                    <p className="mt-1 text-[16px] leading-6 text-pretty text-text/60">{version.story}</p>
                  </div>
                  <p
                    className={`shrink-0 text-[15px] whitespace-nowrap ${
                      tookOver ? "rounded-full bg-text px-4 py-1.5 font-medium text-bg" : "text-text/60"
                    }`}
                  >
                    {version.outcome}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        <section id="start" className="mx-auto max-w-6xl scroll-mt-8 px-4 pt-32 sm:px-8 sm:pt-44">
          <div className="grid overflow-hidden rounded-[28px] border border-white/10 bg-panel lg:grid-cols-[1fr_1.15fr]">
            <div className="p-7 sm:p-12">
              <SectionTitle>Start with the calls you already make</SectionTitle>
              <p className="mt-5 max-w-md text-[17px] leading-7 text-pretty text-text/65">
                Paste this prompt into Claude Code, Cursor or Codex, in your own project. It adds a small logger, runs
                the scan and tells you which step to replace first.
              </p>
              <p className="mt-4 max-w-md text-[17px] leading-7 text-pretty text-text/65">
                The log stays on your machine, and nothing is committed for you.
              </p>
              <div className="mt-9">
                <CopyPrompt prompt={SETUP_PROMPT} look="solid" />
              </div>
            </div>
            <div className="relative border-t border-white/10 bg-bg/60 lg:border-t-0 lg:border-l">
              <pre
                tabIndex={0}
                aria-label="The setup prompt"
                className="h-[22rem] overflow-y-auto p-7 font-mono text-[13px] leading-6 whitespace-pre-wrap text-text/70 sm:p-10 lg:absolute lg:inset-0 lg:h-auto"
              >
                {PROMPT_PREVIEW}
              </pre>
              <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-[#131312] to-transparent" />
            </div>
          </div>
        </section>
      </main>

      <footer className="mt-32 overflow-hidden">
        <p
          aria-hidden
          className="-mb-[0.22em] text-center text-[19vw] leading-none font-semibold tracking-[-0.04em] text-white/[0.05] select-none"
        >
          Swapdown
        </p>
        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-[14px] text-text/60 sm:flex-row sm:justify-between sm:px-8">
            <p>Open source, Apache-2.0.</p>
            <a href={REPO_URL} target="_blank" rel="noreferrer" className="transition-colors hover:text-text">
              Source on GitHub
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[34px] leading-[1.1] font-medium tracking-[-0.025em] text-balance sm:text-[46px]">{children}</h2>
  );
}

function Section({ id, title, text, children }: { id?: string; title: string; text?: string; children: ReactNode }) {
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-8 px-5 pt-32 sm:px-8 sm:pt-44">
      <div className="max-w-2xl">
        <SectionTitle>{title}</SectionTitle>
        {text && <p className="mt-5 max-w-xl text-[17px] leading-7 text-pretty text-text/65">{text}</p>}
      </div>
      {children}
    </section>
  );
}
