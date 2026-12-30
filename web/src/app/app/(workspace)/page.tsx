import type { Metadata } from "next";
import { Traces } from "@/components/app/Traces";

export const metadata: Metadata = { title: "Traces | Swapdown" };

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function TracesPage() {
  return <Traces />;
}
