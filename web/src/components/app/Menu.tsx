"use client";

import { ChartNoAxesColumn, CircleUserRound, Database, House, LogOut, MessagesSquare, Plug, Scale, type LucideIcon } from "lucide-react";
import {
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarGroupLabel,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
} from "@/components/motion/animated-sidebar";
import { callApp, type Job } from "@/lib/app";

type PageLink = { href: string; name: string; icon: LucideIcon };

const WORKSPACE_PAGES: PageLink[] = [
  { href: "/app", name: "Overview", icon: House },
  { href: "/app/calls", name: "Calls", icon: MessagesSquare },
];
const JOB_PAGES: PageLink[] = [
  { href: "/app/compare", name: "Compare", icon: Scale },
  { href: "/app/training", name: "Training", icon: ChartNoAxesColumn },
  { href: "/app/training-data", name: "Training data", icon: Database },
];
const SETUP_PAGES: PageLink[] = [{ href: "/app/connect", name: "Connect", icon: Plug }];
const ACCOUNT_PAGE: PageLink = { href: "/app/account", name: "Account", icon: CircleUserRound };

export const PAGE_NAMES: Record<string, string> = Object.fromEntries(
  [...WORKSPACE_PAGES, ...JOB_PAGES, ...SETUP_PAGES, ACCOUNT_PAGE].map((page) => [page.href, page.name]),
);

const ITEM = "rounded-lg";

type PageMenuProps = { path: string; jobs: Job[]; job: Job | null; onPick: (id: string) => void };

export function PageMenu({ path, jobs, job, onPick }: PageMenuProps) {
  return (
    <AnimatedSidebarContent className="gap-3">
      <Group path={path} pages={WORKSPACE_PAGES} />
      <Group path={path} pages={JOB_PAGES} label={<JobName jobs={jobs} job={job} onPick={onPick} />} />
      <Group path={path} pages={SETUP_PAGES} label="Set up" />
    </AnimatedSidebarContent>
  );
}

function Group({ path, pages, label }: { path: string; pages: PageLink[]; label?: React.ReactNode }) {
  return (
    <AnimatedSidebarGroup className="py-0">
      {label && (
        <AnimatedSidebarGroupLabel className="px-3 text-[12px] leading-7 tracking-normal normal-case">{label}</AnimatedSidebarGroupLabel>
      )}
      <AnimatedSidebarMenu hoverPillClassName="rounded-lg">
        {pages.map(({ href, name, icon: Icon }) => (
          <AnimatedSidebarMenuItem key={href}>
            <AnimatedSidebarMenuButton href={href} isActive={path === href} icon={<Icon className="size-4" />} className={ITEM}>
              {name}
            </AnimatedSidebarMenuButton>
          </AnimatedSidebarMenuItem>
        ))}
      </AnimatedSidebarMenu>
    </AnimatedSidebarGroup>
  );
}

/** The job the pages below are about. With more than one, it is where another is picked. */
function JobName({ jobs, job, onPick }: Omit<PageMenuProps, "path">) {
  if (!job) return "Your job";
  if (jobs.length === 1) return <span className="block truncate">{job.name}</span>;
  return (
    <select aria-label="Job" value={job.id} onChange={(event) => onPick(event.target.value)} className="-ml-1 w-full bg-background py-1 text-text">
      {jobs.map((item) => (
        <option key={item.id} value={item.id}>
          {item.name}
        </option>
      ))}
    </select>
  );
}

export function AccountMenu({ path, email }: { path: string; email: string }) {
  return (
    <AnimatedSidebarFooter className="px-3">
      <AnimatedSidebarMenu hoverPillClassName="rounded-lg">
        <AnimatedSidebarMenuItem>
          <AnimatedSidebarMenuButton
            href={ACCOUNT_PAGE.href}
            isActive={path === ACCOUNT_PAGE.href}
            icon={<CircleUserRound className="size-4" />}
            className={ITEM}
          >
            {email || "Account"}
          </AnimatedSidebarMenuButton>
        </AnimatedSidebarMenuItem>
        <AnimatedSidebarMenuItem>
          <AnimatedSidebarMenuButton onSelect={logOut} icon={<LogOut className="size-4" />} className={`cursor-pointer ${ITEM}`}>
            Log out
          </AnimatedSidebarMenuButton>
        </AnimatedSidebarMenuItem>
      </AnimatedSidebarMenu>
    </AnimatedSidebarFooter>
  );
}

async function logOut() {
  await callApp("/logout", "POST");
  // A full page load, so nothing of this workspace stays in memory.
  window.location.pathname = "/login";
}
