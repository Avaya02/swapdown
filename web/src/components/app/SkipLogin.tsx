"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { callApp, pageAfterLogin } from "@/lib/app";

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
