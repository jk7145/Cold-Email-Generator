import { redirect } from "next/navigation";
import { getStoredMatches, getProfile } from "@/lib/service";

export const dynamic = "force-dynamic";

// Sidebar entry: opens the top-ranked person (or the last one you had open,
// which for now is simply the best match).
export default function ProfileIndex() {
  if (!getProfile()?.confirmed) redirect("/background");
  const matches = getStoredMatches();
  if (matches.length) redirect(`/profile/${matches[0].person_id}`);
  redirect("/people");
}
