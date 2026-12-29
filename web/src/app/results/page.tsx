import type { Metadata } from "next";
import { Results } from "@/components/results/Results";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Results | Swapdown",
  description: "A small model trained on a real product's job: its scores before and after, how it learned, and what the test can't prove.",
};

export default function ResultsPage() {
  return (
    <div className="flex min-h-full flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-6 pb-28 sm:px-8">
        <Results />
      </main>
    </div>
  );
}
