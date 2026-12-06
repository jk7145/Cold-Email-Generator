import { redirect } from "next/navigation";
import { getStoredMatches, getProfile } from "@/lib/service";

export const dynamic = "force-dynamic";

export default function EmailIndex() {
  if (!getProfile()?.confirmed) redirect("/background");
  const matches = getStoredMatches();
  if (matches.length) redirect(`/email/${matches[0].person_id}`);
  redirect("/people");
}
