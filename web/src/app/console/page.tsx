import { redirect } from "next/navigation";

// The console showed synthetic invoices. Links to it now lead to the result on real data.
export default function OldConsolePage() {
  redirect("/results");
}
