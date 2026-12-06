import { NextRequest, NextResponse } from "next/server";
import { getProfile, saveProfile, computeMatches } from "@/lib/service";
import type { UserProfile } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ profile: getProfile() });
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const profile = body.profile as UserProfile;
  if (!profile || !Array.isArray(profile.skills) || !Array.isArray(profile.interests)) {
    return NextResponse.json({ error: "Invalid profile payload" }, { status: 400 });
  }
  const confirmed = !!body.confirmed;
  saveProfile(profile, confirmed);
  if (confirmed) {
    const matches = await computeMatches(profile);
    return NextResponse.json({ ok: true, ranked: matches.length });
  }
  return NextResponse.json({ ok: true });
}
