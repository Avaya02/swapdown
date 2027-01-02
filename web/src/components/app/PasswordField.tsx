"use client";

import { useState, type ComponentProps } from "react";
import { HiddenIcon, VisibleIcon } from "../Icons";
import { FIELD } from "./parts";

type PasswordFieldProps = Omit<ComponentProps<"input">, "type"> & { id: string; label: string; fieldClass?: string };

/** A password with a button that shows what was typed. */
export function PasswordField({ id, label, fieldClass = FIELD, ...input }: PasswordFieldProps) {
  const [isShown, setIsShown] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="block text-[14px]">
        {label}
      </label>
      <div className="relative mt-2">
        <input
          id={id}
          type={isShown ? "text" : "password"}
          required
          maxLength={200}
          spellCheck={false}
          autoCapitalize="none"
          className={`w-full ${fieldClass} pr-12`}
          {...input}
        />
        <button
          type="button"
          aria-label={isShown ? "Hide password" : "Show password"}
          onClick={() => setIsShown(!isShown)}
          className="absolute inset-y-0 right-0 grid w-12 cursor-pointer place-items-center rounded-r-lg text-text/60 transition-colors hover:text-text"
        >
          {isShown ? <HiddenIcon /> : <VisibleIcon />}
        </button>
      </div>
    </div>
  );
}
