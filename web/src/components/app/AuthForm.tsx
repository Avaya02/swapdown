"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { callApp, pageAfterLogin } from "@/lib/app";
import { GoogleButton } from "./GoogleButton";
import { BUTTON, FIELD } from "./parts";
import { PasswordField } from "./PasswordField";

const WORDS = {
  login: { path: "/login", button: "Log in", busy: "Logging in…" },
  signup: { path: "/sign-up", button: "Create account", busy: "Creating your account…" },
};

/** Google, or an email and password. Signing up also asks for a workspace name. */
export function AuthForm({ kind }: { kind: keyof typeof WORDS }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const words = WORDS[kind];
  const isNew = kind === "signup";

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsBusy(true);
    setProblem("");
    try {
      await callApp(words.path, "POST", Object.fromEntries(new FormData(event.currentTarget)));
      router.replace(pageAfterLogin());
    } catch (error) {
      setProblem((error as Error).message);
      setIsBusy(false);
      if (!isNew) form.current?.querySelector<HTMLInputElement>("#password")?.select();
    }
  }

  return (
    <>
      <GoogleButton />
      {/* "post" keeps the password out of the address if the form is sent before the page's script has loaded. */}
      <form ref={form} method="post" onSubmit={send} className="space-y-4">
        {isNew && (
          <Field id="workspace_name" label="Workspace name" autoComplete="organization" maxLength={60} placeholder="Your team or product" />
        )}
        <Field id="email" label="Email" type="email" autoComplete="username" maxLength={200} aria-describedby="problem" />
        <div>
          <PasswordField
            id="password"
            name="password"
            label="Password"
            autoComplete={isNew ? "new-password" : "current-password"}
            minLength={isNew ? 12 : undefined}
            aria-describedby={isNew ? "password-help problem" : "problem"}
          />
          {isNew && (
            <p id="password-help" className="mt-1.5 text-[13px] text-text/60">
              At least 12 characters.
            </p>
          )}
        </div>
        <p id="problem" role="alert" className="text-[14px] leading-6 text-amber-400 empty:hidden">
          {problem}
        </p>
        <button type="submit" disabled={isBusy} className={`w-full ${BUTTON}`}>
          {isBusy ? words.busy : words.button}
        </button>
      </form>
    </>
  );
}

function Field({ id, label, ...input }: React.ComponentProps<"input"> & { id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-[14px]">
        {label}
      </label>
      <input id={id} name={id} required className={`mt-2 w-full ${FIELD}`} {...input} />
    </div>
  );
}
