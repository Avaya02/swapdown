import type { Metadata } from "next";
import { AuthForm } from "@/components/app/AuthForm";
import { AuthPage } from "@/components/app/AuthPage";

export const metadata: Metadata = { title: "Create an account | Swapdown", robots: { index: false } };

export default function SignUpPage() {
  return (
    <AuthPage title="Create your account" note="You get your own private workspace, empty until you send it something." other={{ text: "Already have an account?", name: "Log in", href: "/login" }}>
      <AuthForm kind="signup" />
    </AuthPage>
  );
}
