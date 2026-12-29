import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = { title: "App | Swapdown", robots: { index: false } };

// The public site has no app server, so there these pages do not exist.
export default function AppLayout({ children }: LayoutProps<"/app">) {
  if (!process.env.SWAPDOWN_APP_API_URL) notFound();
  return children;
}
