import { redirect } from "next/navigation";

// The login page moved here from /app/login, which may still be in someone's bookmarks.
export default function OldLoginPage() {
  redirect("/login");
}
