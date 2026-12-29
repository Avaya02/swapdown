"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { callApp } from "@/lib/app";
import { LogoIcon } from "../Icons";
import { BUTTON, FIELD } from "./parts";

export function Login() {
  const router = useRouter();
  const [problem, setProblem] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsBusy(true);
    setProblem("");
    try {
      await callApp("/login", "POST", { email: form.get("email"), password: form.get("password") });
      router.push("/app/calls");
    } catch (error) {
      setProblem((error as Error).message);
      setIsBusy(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 py-16">
      <LogoIcon className="size-8" />
      <h1 className="mt-6 text-[28px] font-medium tracking-tight">Sign in to Swapdown</h1>
      <p className="mt-2 text-[15px] leading-6 text-text/60">Accounts are by invitation.</p>
      <form onSubmit={signIn} className="mt-8 space-y-5">
        <label className="block text-[15px]">
          Email
          <input name="email" type="email" autoComplete="username" required className={`mt-2 w-full ${FIELD}`} />
        </label>
        <label className="block text-[15px]">
          Password
          <input name="password" type="password" autoComplete="current-password" required className={`mt-2 w-full ${FIELD}`} />
        </label>
        <button type="submit" disabled={isBusy} className={`w-full ${BUTTON}`}>
          {isBusy ? "Signing in…" : "Sign in"}
        </button>
        <p role="alert" className="min-h-6 text-[15px] leading-6 text-amber-400">
          {problem}
        </p>
      </form>
    </main>
  );
}
