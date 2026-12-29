import Link from "next/link";
import { GitHubIcon, LogoIcon } from "./Icons";

export const REPO_URL = "https://github.com/Avaya02/swapdown";

const LINK = "rounded-full px-2.5 py-2.5 text-[15px] whitespace-nowrap text-text/70 transition-colors hover:text-text sm:px-4";

export function SiteHeader() {
  // A site built without the app has nothing to log in to.
  const hasApp = Boolean(process.env.SWAPDOWN_APP_API_URL);
  return (
    <header className="flex h-20 items-center justify-between px-5 sm:px-8">
      <Link href="/" className="flex items-center gap-3 text-text">
        <LogoIcon />
        <span className="text-[19px] font-medium tracking-tight">Swapdown</span>
      </Link>
      <nav aria-label="Main" className="flex items-center gap-1 sm:gap-3">
        <Link href="/results" className={LINK}>
          Results
        </Link>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noreferrer"
          aria-label="Swapdown on GitHub"
          className="grid size-10 place-items-center rounded-full border border-white/10 text-text/80 transition-colors hover:border-white/25 hover:text-text"
        >
          <GitHubIcon />
        </a>
        {hasApp && (
          <Link href="/login" className={LINK}>
            Log in
          </Link>
        )}
        <Link
          href="/#start"
          className="hidden rounded-full bg-text px-5 py-2.5 text-[15px] font-medium text-bg transition-opacity hover:opacity-85 md:block"
        >
          Get started
        </Link>
      </nav>
    </header>
  );
}
