"use client";

import { CircleUserRound, Layers, ListTree, LogOut, Plug, type LucideIcon } from "lucide-react";
import {
  AnimatedSidebarContent,
  AnimatedSidebarFooter,
  AnimatedSidebarGroup,
  AnimatedSidebarMenu,
  AnimatedSidebarMenuButton,
  AnimatedSidebarMenuItem,
} from "@/components/motion/animated-sidebar";
import { callApp } from "@/lib/app";

type PageLink = { href: string; name: string; icon: LucideIcon };

const PAGES: PageLink[] = [
  { href: "/app", name: "Traces", icon: ListTree },
  { href: "/app/jobs", name: "Jobs", icon: Layers },
  { href: "/app/connect", name: "Connect", icon: Plug },
];
const ACCOUNT_PAGE: PageLink = { href: "/app/account", name: "Account", icon: CircleUserRound };

export const PAGE_NAMES: Record<string, string> = Object.fromEntries(
  [...PAGES, ACCOUNT_PAGE].map((page) => [page.href, page.name]),
);

const ITEM = "rounded-lg";

export function PageMenu({ path }: { path: string }) {
  return (
    <AnimatedSidebarContent>
      <AnimatedSidebarGroup className="py-0">
        <AnimatedSidebarMenu hoverPillClassName="rounded-lg">
          {PAGES.map(({ href, name, icon: Icon }) => (
            <AnimatedSidebarMenuItem key={href}>
              <AnimatedSidebarMenuButton href={href} isActive={path === href} icon={<Icon className="size-4" />} className={ITEM}>
                {name}
              </AnimatedSidebarMenuButton>
            </AnimatedSidebarMenuItem>
          ))}
        </AnimatedSidebarMenu>
      </AnimatedSidebarGroup>
    </AnimatedSidebarContent>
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
