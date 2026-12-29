import { Runs } from "@/components/app/Runs";

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function RunsPage() {
  return <Runs />;
}
