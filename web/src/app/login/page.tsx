import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Login, SkipLogin } from "@/components/app/Login";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { LogoIcon } from "@/components/Icons";
import { pct } from "@/lib/format";
import { trainingRun } from "@/lib/training";

export const metadata: Metadata = { title: "Log in | Swapdown", robots: { index: false } };

const { student, big } = trainingRun.models;

export default function LoginPage() {
  if (!process.env.SWAPDOWN_APP_API_URL) notFound();
  return (
    <div className="grid min-h-dvh flex-1 lg:grid-cols-[1fr_1.1fr]">
      <main className="flex flex-col px-5 py-6 sm:px-8">
        <Link href="/" className="flex items-center gap-3 self-start">
          <LogoIcon />
          <span className="text-[19px] font-medium tracking-tight">Swapdown</span>
        </Link>
        <div className="mx-auto flex w-full max-w-[22.5rem] flex-1 flex-col justify-center py-14">
          <h1 className="text-[34px] leading-tight font-medium tracking-[-0.025em]">Log in</h1>
          <p className="mt-2 text-[16px] leading-6 text-text/60">See your calls, your models and what to switch.</p>
          <Login />
          <p className="mt-8 text-[14px] leading-6 text-pretty text-text/60">
            Accounts are by invitation. If you forgot your password, ask the person who invited you for a new one.
          </p>
          <Suspense>
            <ReturningVisitor />
          </Suspense>
        </div>
      </main>
      <aside className="relative m-3 hidden overflow-hidden rounded-[28px] lg:flex lg:flex-col lg:justify-end">
        <HeroBackdrop />
        <div className="relative bg-linear-to-t from-black/85 to-transparent p-12 pt-40">
          <p className="max-w-lg text-[34px] leading-[1.15] font-medium tracking-[-0.025em] text-balance text-white">
            A small model learned a real product&apos;s job.
          </p>
          <p className="mt-4 max-w-md text-[17px] leading-7 text-pretty text-white/80">
            Training took its score from {pct(student.before!.score)} to {pct(student.after.score)}. The big model doing that job
            today scores {pct(big.after.score)}.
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
