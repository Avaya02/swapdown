import { Connect } from "@/components/app/Connect";

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function ConnectPage() {
  return <Connect />;
}
