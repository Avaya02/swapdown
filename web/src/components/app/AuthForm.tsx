"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { callApp, pageAfterLogin } from "@/lib/app";
import { TickIcon } from "../Icons";
import { AUTH_BUTTON, AUTH_FIELD, AUTH_PROBLEM } from "./authStyles";
import { GoogleButton } from "./GoogleButton";
import { PasswordField } from "./PasswordField";

const WORDS = {
  login: { path: "/login", button: "Log in", busy: "Logging in…" },
  signup: { path: "/sign-up", button: "Create account", busy: "Creating your account…" },
};
const MIN_PASSWORD = 12; // The same as SignUpRequest in src/swapdown/hosted/schemas.py.

/** Google, or an email and password. Signing up also asks for a workspace name. */
export function AuthForm({ kind }: { kind: keyof typeof WORDS }) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const [problem, setProblem] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [passwordLength, setPasswordLength] = useState(0);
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
      <form ref={form} method="post" onSubmit={send} className="space-y-5">
        <Field id="email" label="Email" type="email" autoComplete="username" maxLength={200} placeholder="you@company.com" aria-describedby="problem" />
        <div>
          <PasswordField
            id="password"
            name="password"
            label="Password"
            fieldClass={AUTH_FIELD}
            autoComplete={isNew ? "new-password" : "current-password"}
            minLength={isNew ? MIN_PASSWORD : undefined}
            onChange={(event) => setPasswordLength(event.target.value.length)}
            aria-describedby={isNew ? "password-help problem" : "problem"}
          />
          {isNew && (
            <p id="password-help" className="mt-2 flex items-center gap-1 text-[14px] text-text/75">
              At least {MIN_PASSWORD} characters
              {passwordLength >= MIN_PASSWORD && <TickIcon className="size-[18px] text-ground" />}
            </p>
          )}
        </div>
        {isNew && (
          <Field id="workspace_name" label="Workspace name" autoComplete="organization" maxLength={60} placeholder="Your team or product" />
        )}
        <p id="problem" role="alert" className={AUTH_PROBLEM}>
          {problem}
        </p>
        <button type="submit" disabled={isBusy} className={AUTH_BUTTON}>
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
      <input id={id} name={id} required className={`mt-2 ${AUTH_FIELD}`} {...input} />
    </div>
  );
}
