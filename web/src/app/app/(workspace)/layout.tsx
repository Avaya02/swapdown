import { Suspense, type ReactNode } from "react";
import { Shell } from "@/components/app/Shell";

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return (
    <Shell>
      {/* The pages read which row is open from the address, which is known only in the browser. */}
      <Suspense>{children}</Suspense>
    </Shell>
  );
}
