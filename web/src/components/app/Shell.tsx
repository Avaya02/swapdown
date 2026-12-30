"use client";

import { PanelLeft, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useState, type ReactNode } from "react";
import {
  AnimatedSidebar,
  AnimatedSidebarClose,
  AnimatedSidebarHeader,
  AnimatedSidebarInset,
  AnimatedSidebarProvider,
  AnimatedSidebarTrigger,
} from "@/components/motion/animated-sidebar";
import { useApp, type Account, type Job } from "@/lib/app";
import { LogoIcon } from "../Icons";
import { AccountMenu, PAGE_NAMES, PageMenu } from "./Menu";
import { Empty, Loaded } from "./parts";

const JobContext = createContext<Job | null>(null);

/** The job picked in the sidebar, or null in a workspace that has none yet. */
export function useJob(): Job | null {
  return use(JobContext);
}

/** Every signed-in page: the workspace, the menu, and the job the pages are about. */
export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const account = useApp<Account>("/me");
  const jobs = useApp<Job[]>("/jobs");
  const [pickedId, setPickedId] = useState("");
  const all = jobs.status === "ready" ? jobs.data : [];
  const job = all.find((item) => item.id === pickedId) ?? all[0] ?? null;
  const workspace = account.status === "ready" ? account.data.workspace_name : "";
  return (
    <AnimatedSidebarProvider className="flex-1">
      <AnimatedSidebar ariaLabel="Workspace">
        <AnimatedSidebarHeader className="h-14 flex-row items-center gap-1 px-5">
          <Link href="/app" className="flex min-w-0 flex-1 items-center gap-3 text-[14px] font-medium">
            <LogoIcon className="size-6 shrink-0" />
            <span className="truncate group-data-[state=collapsed]/sidebar:hidden">{workspace}</span>
          </Link>
          <AnimatedSidebarClose className="-mr-2 text-muted-foreground hover:bg-muted md:hidden">
            <X aria-hidden className="size-4" />
          </AnimatedSidebarClose>
        </AnimatedSidebarHeader>
        <PageMenu path={path} jobs={all} job={job} onPick={setPickedId} />
        <AccountMenu path={path} email={account.status === "ready" ? account.data.email : ""} />
      </AnimatedSidebar>
      <AnimatedSidebarInset>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b border-white/10 bg-bg px-3 sm:px-5">
          <AnimatedSidebarTrigger className="size-9 rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-text">
            <PanelLeft aria-hidden className="size-4" />
          </AnimatedSidebarTrigger>
          <p className="flex min-w-0 gap-2 text-[14px]">
            <span className="truncate text-text/60">{workspace}</span>
            <span className="text-text/30">/</span>
            <span className="shrink-0">{PAGE_NAMES[path]}</span>
          </p>
        </header>
        <div className="mx-auto w-full max-w-[84rem] min-w-0 flex-1 px-4 pt-7 pb-20 sm:px-8">
          {account.status === "error" ? (
            <Empty title="This did not load">{account.message}</Empty>
          ) : (
            <Loaded state={jobs} empty="Nothing here yet">
              {/* The key starts every page afresh when another job is picked. */}
              {() => (
                <JobContext key={job?.id} value={job}>
                  {children}
                </JobContext>
              )}
            </Loaded>
          )}
        </div>
      </AnimatedSidebarInset>
    </AnimatedSidebarProvider>
  );
}
