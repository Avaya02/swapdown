import Link from "next/link";
import { pct } from "@/lib/api";
import { trainingRun } from "@/lib/training";

// The home page's pointer to the second job, which ran on real data.
export function RealJob() {
  const { student, big } = trainingRun.models;
  return (
    <div className="mt-16 flex flex-col gap-6 border-y border-white/10 py-8 md:flex-row md:items-center md:justify-between md:gap-12">
      <p className="max-w-2xl text-[19px] leading-8 text-pretty text-text/60">
        <span className="text-text">Then we tried it on real data.</span> On a second job, reading what AI answers say
        about a brand, training took a 4B model from {pct(student.before!.score)} to{" "}
        <span className="text-text">{pct(student.after.score)}</span>. The big model scores {pct(big.after.score)}.
      </p>
      <Link
        href="/console#training"
        className="shrink-0 self-start rounded-full border border-white/15 px-6 py-3 text-[15px] font-medium transition-colors hover:border-white/35 md:self-auto"
      >
        See the training run
      </Link>
    </div>
  );
}
