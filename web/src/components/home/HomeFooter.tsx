import Link from "next/link";
import { LogoIcon } from "@/components/Icons";
import { REPO_URL } from "@/components/SiteHeader";
import { WRAP } from "./parts";

const LINK = "py-2 text-text/85 transition-colors hover:text-text";

export function HomeFooter({ hasApp }: { hasApp: boolean }) {
  return (
    <footer className="on-plum border-t-[length:var(--u)] border-lilac bg-deep">
      <div className={`${WRAP} flex flex-col gap-8 py-12 text-[15px] sm:flex-row sm:items-center sm:justify-between`}>
        <p className="flex items-center gap-3">
          <LogoIcon />
          <span>Open source, Apache-2.0</span>
        </p>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7">
          <Link href="/results" className={LINK}>
            Results
          </Link>
          <a href={REPO_URL} target="_blank" rel="noreferrer" className={LINK}>
            GitHub
          </a>
          {hasApp && (
            <>
              <Link href="/login" className={LINK}>
                Log in
              </Link>
              <Link href="/signup" className={LINK}>
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </footer>
  );
}
