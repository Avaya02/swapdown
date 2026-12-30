import type { Metadata } from "next";
import { Overview } from "@/components/app/Overview";

export const metadata: Metadata = { title: "Overview | Swapdown" };

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function OverviewPage() {
  return <Overview />;
}
