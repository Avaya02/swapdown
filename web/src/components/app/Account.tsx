"use client";

import { useState, type FormEvent } from "react";
import { callApp, useApp, type Account as AccountInfo } from "@/lib/app";
import { BUTTON, Card, Facts, Loaded, PageTitle } from "./parts";
import { PasswordField } from "./PasswordField";

export function Account() {
  const account = useApp<AccountInfo>("/me");
  return (
    <>
      <PageTitle title="Account">Who you are here, and how you log in.</PageTitle>
      <Loaded state={account} empty="No account found">
        {(data) => (
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <Card title="You">
              <Facts
                rows={[
                  ["Email", data.email],
                  ["Workspace", data.workspace_name],
                  ["You log in with", data.has_password ? "Your password" : "Google"],
                ]}
              />
            </Card>
            {data.has_password && (
              <Card title="Change your password" note="Every other browser you are logged in on is logged out.">
                <ChangePassword email={data.email} />
              </Card>
            )}
          </div>
        )}
      </Loaded>
    </>
  );
}

function ChangePassword({ email }: { email: string }) {
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [isDone, setIsDone] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const typed = new FormData(form);
    setIsBusy(true);
    setProblem("");
    setIsDone(false);
    try {
      await callApp("/password", "POST", { current: typed.get("current"), new: typed.get("new") });
      form.reset();
      setIsDone(true);
    } catch (error) {
      setProblem((error as Error).message);
    }
    setIsBusy(false);
  }

  return (
    <form method="post" onSubmit={save} className="max-w-sm space-y-5">
      {/* Tells a password manager whose password this is. */}
      <input type="email" name="email" value={email} readOnly hidden autoComplete="username" />
      <PasswordField id="current" name="current" label="Current password" autoComplete="current-password" />
      <div>
        <PasswordField id="new" name="new" label="New password" autoComplete="new-password" minLength={12} aria-describedby="new-help" />
        <p id="new-help" className="mt-2 text-[13px] text-text/60">
          At least 12 characters.
        </p>
      </div>
      <button type="submit" disabled={isBusy} className={BUTTON}>
        {isBusy ? "Saving…" : "Change password"}
      </button>
      <p role="alert" className="text-[14px] leading-6 text-amber-400 empty:hidden">
        {problem}
      </p>
      <p role="status" className="text-[14px] leading-6 text-emerald-300 empty:hidden">
        {isDone && "Password changed."}
      </p>
    </form>
  );
}
