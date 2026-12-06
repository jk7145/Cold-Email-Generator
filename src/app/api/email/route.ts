import { NextRequest, NextResponse } from "next/server";
import { getDraft, saveDraft, getMatchFor, getProfile } from "@/lib/service";
import { verifyDraft, buildClaimMapSafe } from "@/lib/emailgen";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const id = new URL(req.url).searchParams.get("person_id") || "";
  return NextResponse.json({ draft: getDraft(id) });
}

export async function PUT(req: NextRequest) {
  const { person_id, subject, body } = await req.json();
  const existing = getDraft(person_id);
  if (!existing) return NextResponse.json({ error: "No draft to edit" }, { status: 404 });
  const match = getMatchFor(person_id);
  const profile = getProfile();
  if (!match || !profile)
    return NextResponse.json({ error: "Missing match/profile" }, { status: 400 });
  const updated = { ...existing, subject, body };
  const verified = verifyDraft(updated, match, profile);
  const claims = verified
    ? buildClaimMapSafe(updated, match, profile)
    : existing.claims.map((c) => ({
        ...c,
        source: c.source + " [EDITED — claim no longer fully verified]",
      }));
  saveDraft({ ...updated, claims, verified });
  return NextResponse.json({ draft: { ...updated, claims }, verified });
}
