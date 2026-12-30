import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";
import { LogoIcon } from "../Icons";
import { SkipLogin } from "./SkipLogin";

const { student, big } = trainingRun.models;
const SCORES = [
  { name: "Small model, before training", score: student.before!.score, bar: "bg-white/35" },
  { name: "Small model, after training", score: student.after.score, bar: "bg-accent" },
  { name: "The big model in use today", score: big.after.score, bar: "bg-text" },
];

type AuthPageProps = { title: string; note: string; children: ReactNode; other: { text: string; name: string; href: string } };

/** The frame of the login and sign-up pages: the form, and beside it a real result. */
export function AuthPage({ title, note, children, other }: AuthPageProps) {
  if (!process.env.SWAPDOWN_APP_API_URL) notFound();
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-2">
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Link href="/" className="flex items-center gap-2.5 self-start">
          <LogoIcon />
          <span className="text-[17px] font-medium tracking-tight">Swapdown</span>
        </Link>
        <div className="mx-auto flex w-full max-w-[22rem] flex-1 flex-col justify-center py-12">
          <h1 className="text-[26px] leading-8 font-medium tracking-[-0.02em]">{title}</h1>
          <p className="mt-2 text-[14px] leading-6 text-pretty text-text/65">{note}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-[14px] text-text/65">
            {other.text}{" "}
            <Link href={other.href} className="text-text underline underline-offset-4">
              {other.name}
            </Link>
          </p>
          <Suspense>
            <ReturningVisitor />
          </Suspense>
        </div>
      </main>
      <aside className="hidden flex-col justify-center border-l border-white/10 bg-panel px-12 lg:flex xl:px-20">
        <div className="w-full max-w-lg">
          <h2 className="text-[24px] leading-8 font-medium tracking-[-0.02em] text-balance">
            One real job, moved to a small model and tested on the same exam.
          </h2>
          <ul className="mt-10 space-y-6">
            {SCORES.map(({ name, score, bar }) => (
              <li key={name}>
                <p className="flex justify-between text-[14px]">
                  <span className="text-text/75">{name}</span>
                  <span className="font-medium tabular-nums">{pct(score)}</span>
                </p>
                <div className="mt-2.5 h-1.5 rounded-full bg-white/[0.07]">
                  <div className={`h-full rounded-full ${bar}`} style={{ width: pct(score) }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-10 text-[13px] leading-5 text-pretty text-text/60">
            {trainingRun.cases} questions the small model had never seen. After training the two are level.{" "}
            <Link href="/results" className="underline underline-offset-4 hover:text-text">
              Every number and its limits
            </Link>
          </p>
        </div>
      </aside>
    </div>
  );
}

async function ReturningVisitor() {
  const hasCookie = (await cookies()).has("swapdown_session");
  return hasCookie ? <SkipLogin /> : null;
}
