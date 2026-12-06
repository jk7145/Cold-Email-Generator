import { NextRequest, NextResponse } from "next/server";
import { computeMatches, getStoredMatches, getProfile } from "@/lib/service";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const profile = getProfile();
  if (!profile || !profile.confirmed) {
    return NextResponse.json(
      { error: "No confirmed profile yet. Complete the Background step first." },
      { status: 400 }
    );
  }
  const url = new URL(req.url);
  const sector = url.searchParams.get("sector") || "";
  const stage = url.searchParams.get("stage") || "";
  const city = url.searchParams.get("city") || "";
  const stored = getStoredMatches();
  const results = (stored.length ? stored : await computeMatches(profile)) as any[];
  // attach person records + filter
  const { loadStartups } = await import("@/lib/db");
  const records = Object.fromEntries(loadStartups().map((r) => [r.id, r]));
  const withPerson = results
    .map((m) => ({
      ...m,
      person: m.person_id ? records[m.person_id] : undefined,
    }))
    .filter((m) => m.person)
    .filter((m) => !sector || m.person.sector === sector)
    .filter((m) => !stage || m.person.stage === stage)
    .filter((m) => !city || m.person.city === city);
  return NextResponse.json({ results: withPerson });
}
