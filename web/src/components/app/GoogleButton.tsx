"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { useApp } from "@/lib/app";
import { QUIET_BUTTON } from "./parts";

// The reasons the server sends people back with (src/swapdown/hosted/google_sign_in.py).
const PROBLEMS: Record<string, string> = {
  google: "Google did not confirm who you are. Try again.",
  password: "This email already has an account with a password. Log in with it below.",
  full: "No more sign-ups today. Try again tomorrow.",
  busy: "Too many tries. Wait a minute, then try again.",
};

/** Shown only when this server has Google login set up. */
export function GoogleButton() {
  const options = useApp<{ google: boolean }>("/sign-in-options");
  if (options.status !== "loading" && !(options.status === "ready" && options.data.google)) return null;
  return (
    // Hidden, not absent, while loading, so the form below does not jump.
    <div className={options.status === "loading" ? "invisible" : ""}>
      {/* A plain link: this address answers by sending the browser to Google. */}
      <a href="/app-api/google" className={`w-full ${QUIET_BUTTON}`}>
        <GoogleIcon />
        Continue with Google
      </a>
      <Suspense>
        <Problem />
      </Suspense>
      <p className="my-6 flex items-center gap-3 text-[13px] text-text/50 before:h-px before:flex-1 before:bg-white/10 after:h-px after:flex-1 after:bg-white/10">or</p>
    </div>
  );
}

function Problem() {
  const text = PROBLEMS[useSearchParams().get("problem") ?? ""];
  return (
    <p role="alert" className="mt-3 text-[14px] leading-6 text-amber-400 empty:hidden">
      {text}
    </p>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.18a11 11 0 0 0 0 9.86l3.66-2.84Z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.07l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38Z" />
    </svg>
  );
}
