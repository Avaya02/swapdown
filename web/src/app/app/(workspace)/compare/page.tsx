import { Compare } from "@/components/app/Compare";

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function ComparePage() {
  return <Compare />;
}
