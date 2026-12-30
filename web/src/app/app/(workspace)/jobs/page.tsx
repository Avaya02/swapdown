import type { Metadata } from "next";
import { Jobs } from "@/components/app/Jobs";

export const metadata: Metadata = { title: "Jobs | Swapdown" };

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function JobsPage() {
  return <Jobs />;
}
