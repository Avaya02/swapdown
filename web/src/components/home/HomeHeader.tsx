import Link from "next/link";
import { GitHubIcon, LogoIcon } from "@/components/Icons";
import { REPO_URL } from "@/components/SiteHeader";
import { WRAP } from "./parts";

const LINK = "px-1 py-2.5 whitespace-nowrap text-text/85 transition-colors hover:text-text";

export function HomeHeader({ hasApp }: { hasApp: boolean }) {
  return (
    <header className={`${WRAP} flex h-20 items-center justify-between`}>
      <Link href="/" className="flex items-center gap-2.5 sm:gap-3">
        <LogoIcon />
        <span className="text-[18px] font-medium tracking-tight sm:text-[20px]">Swapdown</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-3 text-[15px] sm:gap-7 sm:text-[16px]">
        <Link href="/results" className={`${LINK} hidden sm:block`}>
          Results
        </Link>
        {/* A site built without the app has nothing to log in to. */}
        {hasApp && (
          <Link href="/login" className={`${LINK} max-[359px]:hidden`}>
            Log in
          </Link>
        )}
        <a href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub" className={`${LINK} hidden sm:block`}>
          <GitHubIcon className="size-6" />
        </a>
        <Link
          href={hasApp ? "/signup" : "#start"}
          className="border border-text/50 px-3 py-2 font-medium whitespace-nowrap transition-colors hover:border-text sm:px-5"
        >
          Get started
        </Link>
      </nav>
    </header>
  );
}
