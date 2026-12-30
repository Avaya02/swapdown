import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import localFont from "next/font/local";
import { LogoIcon } from "@/components/Icons";
import { REPO_URL } from "@/components/SiteHeader";
import { pct } from "@/lib/format";
import { PROMPT_FILE } from "@/lib/setupPrompt";
import run from "@/lib/training-run.json";
import { LoadTest, Setup } from "./LoadTest";
import styles from "./home.module.css";

const archivo = localFont({ src: "./archivo.woff2", weight: "100 900", display: "swap" });
const setup = readFileSync(join(process.cwd(), "public", PROMPT_FILE), "utf8");
const { student, big } = run.models;

export const metadata: Metadata = {
  title: "Small model. Same job. | Swapdown",
  robots: { index: false, follow: false },
};

export default function HomeV2() {
  return (
    <main className={`${styles.page} ${archivo.className}`}>
      <LoadTest prompt={setup}>
        <header className={styles.header}>
          <Link className={styles.logo} href="/">
            <LogoIcon className={styles.mark} />
            Swapdown
          </Link>
          {process.env.SWAPDOWN_APP_API_URL && <Link href="/login">Log in</Link>}
        </header>
      </LoadTest>

      <section className={styles.chapter} id="exam">
        <div>
          <h2>Level on a real job.</h2>
          <p>
            Both models picked out praise and criticism in what AI assistants said about a brand.
            The exam used {run.cases} cases the small model had never seen in training.
          </p>
          <dl className={styles.results}>
            <div>
              <dt>Small model, before training</dt>
              <dd>{pct(student.before.score)}</dd>
            </div>
            <div>
              <dt>Small model, after training</dt>
              <dd>{pct(student.after.score)}</dd>
            </div>
            <div>
              <dt>Big model</dt>
              <dd>{pct(big.after.score)}</dd>
            </div>
          </dl>
          <div className={styles.note}>
            <small>Heights show exam scores. Widths aren’t to scale.</small>
            <Link href="/results">Full results <Arrow /></Link>
          </div>
        </div>
      </section>

      <section className={styles.chapter} id="process">
        <div>
          <h2>How a job moves over.</h2>
          <ol className={styles.steps}>
            <li><strong>Find</strong>Scan your app’s calls for a repeated job.</li>
            <li><strong>Train</strong>Teach the small model with checked examples.</li>
            <li><strong>Test</strong>Give both models the same unseen cases.</li>
            <li><strong>Switch</strong>Move traffic over gradually if it passes.</li>
          </ol>
        </div>
      </section>

      <section className={styles.chapter} id="safety">
        <div>
          <h2>If an answer fails, the big model steps back in.</h2>
          <p>
            Too many failures switch the small model off. Only a person can turn it back on.
          </p>
        </div>
      </section>

      <section className={styles.chapter} id="start">
        <div>
          <h2>Start with your app.</h2>
          <p>Paste the setup prompt into Claude Code, Cursor or Codex. The log stays on your machine.</p>
          <div className={styles.setup}>
            <Setup prompt={setup} />
            <a href={REPO_URL}>GitHub <Arrow /></a>
          </div>
        </div>
      </section>
    </main>
  );
}

function Arrow() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M3 13 13 3M3 3h10v10" />
    </svg>
  );
}
