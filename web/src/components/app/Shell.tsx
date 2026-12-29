"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useState, type ReactNode } from "react";
import { callApp, useApp, type Account, type Job } from "@/lib/app";
import { Empty } from "../results/parts";
import { LogoIcon } from "../Icons";
import { FIELD } from "./parts";

const LINKS = [
  { href: "/app/calls", name: "Calls" },
  { href: "/app/training-data", name: "Training data" },
  { href: "/app/training", name: "Training" },
  { href: "/app/compare", name: "Compare" },
  { href: "/app/connect", name: "Connect" },
];

const JobContext = createContext<Job | null>(null);

/** The job picked in the sidebar, or null in a workspace that has none yet. */
export function useJob(): Job | null {
  return use(JobContext);
}

/** Every signed-in page: the workspace, the menu, and the job the pages are about. */
export function Shell({ children }: { children: ReactNode }) {
  const account = useApp<Account>("/me");
  const jobs = useApp<Job[]>("/jobs");
  const [pickedId, setPickedId] = useState("");
  if (account.status === "error" || jobs.status === "error") {
    const failed = account.status === "error" ? account : jobs;
    return (
      <main className="mx-auto w-full max-w-xl px-5 py-24">
        <Empty>{failed.status === "error" && failed.message}</Empty>
      </main>
    );
  }
  if (account.status !== "ready" || jobs.status !== "ready") {
    return <p className="sr-only" role="status">Loading your workspace</p>;
  }
  const job = jobs.data.find((item) => item.id === pickedId) ?? jobs.data[0] ?? null;
  return (
    <div className="flex min-h-full flex-1 flex-col lg:flex-row">
      <aside className="flex flex-col border-b border-white/10 px-5 py-4 lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:border-r lg:border-b-0 lg:py-7">
        <div className="flex items-center gap-3">
          <LogoIcon />
          <span className="min-w-0 truncate text-[16px] font-medium">{account.data.workspace_name}</span>
        </div>
        {jobs.data.length > 1 && job && <JobPicker jobs={jobs.data} job={job} onPick={setPickedId} />}
        <Menu />
        <div className="mt-4 flex items-center justify-between gap-3 text-[13px] text-text/60 lg:mt-auto lg:block">
          <Link href="/app/account" className="block truncate underline-offset-4 hover:text-text hover:underline">
            {account.data.email}
          </Link>
          <button type="button" onClick={logOut} className="shrink-0 underline underline-offset-4 hover:text-text lg:mt-2">
            Log out
          </button>
        </div>
      </aside>
      <main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-5 pt-8 pb-24 sm:px-8 lg:pt-10">
        {/* The key starts every page afresh when another job is picked. */}
        <JobContext key={job?.id} value={job}>
          {children}
        </JobContext>
      </main>
    </div>
  );
}

async function logOut() {
  await callApp("/logout", "POST");
  // A full page load, so nothing of this workspace stays in memory.
  window.location.pathname = "/login";
}

function Menu() {
  const path = usePathname();
  return (
    <nav aria-label="Workspace" className="mt-4 -mx-2 flex overflow-x-auto sm:gap-1 lg:mt-8 lg:flex-col">
      {LINKS.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={path === link.href ? "page" : undefined}
          className={`rounded-lg px-2 py-2 text-[14px] whitespace-nowrap sm:px-3 sm:text-[15px] transition-colors ${
            path === link.href ? "bg-white/[0.08] text-text" : "text-text/60 hover:text-text"
          }`}
        >
          {link.name}
        </Link>
      ))}
    </nav>
  );
}

function JobPicker({ jobs, job, onPick }: { jobs: Job[]; job: Job; onPick: (id: string) => void }) {
  return (
    <label className="mt-4 block text-[13px] text-text/60 lg:mt-7">
      Job
      <select value={job.id} onChange={(event) => onPick(event.target.value)} className={`mt-1.5 w-full ${FIELD}`}>
        {jobs.map((item) => (
          <option key={item.id} value={item.id}>
            {item.name}
          </option>
        ))}
      </select>
    </label>
  );
}
