import type { Metadata } from "next";
import { Account } from "@/components/app/Account";

export const metadata: Metadata = { title: "Account | Swapdown" };

// The shell shows nothing until it knows who is signed in, so there is no instant view to check.
export const instant = false;

export default function AccountPage() {
  return <Account />;
}
