"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { callApp, pageAfterLogin } from "@/lib/app";
import { BUTTON, FIELD } from "./parts";
import { PasswordField } from "./PasswordField";

export function Login() {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState("");
  const [isBusy, setIsBusy] = useState(false);

  async function logIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const typed = new FormData(event.currentTarget);
    setIsBusy(true);
    setProblem("");
    try {
      await callApp("/login", "POST", { email: typed.get("email"), password: typed.get("password") });
      router.replace(pageAfterLogin());
    } catch (error) {
      setProblem((error as Error).message);
      setIsBusy(false);
      form.current?.querySelector<HTMLInputElement>("#password")?.select();
    }
  }

  return (
    // "post" keeps the password out of the address if the form is sent before the page's script has loaded.
    <form ref={form} method="post" onSubmit={logIn} className="mt-9 space-y-5">
      <div>
        <label htmlFor="email" className="block text-[15px]">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={200}
          autoFocus
          aria-invalid={problem !== ""}
          aria-describedby="login-problem"
          className={`mt-2 w-full ${FIELD}`}
        />
      </div>
      <PasswordField
        id="password"
        name="password"
        label="Password"
        autoComplete="current-password"
        aria-invalid={problem !== ""}
        aria-describedby="login-problem"
      />
      <p id="login-problem" role="alert" className="text-[15px] leading-6 text-amber-400 empty:hidden">
        {problem}
      </p>
      <button type="submit" disabled={isBusy} className={`w-full py-3 ${BUTTON}`}>
        {isBusy ? "Logging in…" : "Log in"}
      </button>
    </form>
  );
}

/** For someone who has a login cookie: if it still works, go straight to the app. */
export function SkipLogin() {
  const router = useRouter();
  useEffect(() => {
    callApp("/me")
      .then(() => router.replace(pageAfterLogin()))
      .catch(() => {}); // The cookie is too old, so the form is the right thing to show.
  }, [router]);
  return null;
}
