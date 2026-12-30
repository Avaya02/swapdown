import type { Metadata } from "next";
import { AuthForm } from "@/components/app/AuthForm";
import { AuthPage } from "@/components/app/AuthPage";

export const metadata: Metadata = { title: "Log in | Swapdown", robots: { index: false } };

export default function LoginPage() {
  return (
    <AuthPage title="Log in to Swapdown" note="See your calls, your models and what to switch." other={{ text: "New here?", name: "Create an account", href: "/signup" }}>
      <AuthForm kind="login" />
    </AuthPage>
  );
}
