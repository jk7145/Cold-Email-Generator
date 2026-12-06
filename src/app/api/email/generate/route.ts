import { NextRequest, NextResponse } from "next/server";
import { makeDraft, setDrafted, getMatchFor, getProfile } from "@/lib/service";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const { person_id } = await req.json();
  if (!person_id) return NextResponse.json({ error: "person_id required" }, { status: 400 });
  if (!getProfile()?.confirmed)
    return NextResponse.json({ error: "Complete the Background step first." }, { status: 400 });
  if (!getMatchFor(person_id))
    return NextResponse.json({ error: "Person not found. Rank people first." }, { status: 404 });
  const draft = await makeDraft(person_id);
  if (!draft) return NextResponse.json({ error: "Draft generation failed" }, { status: 500 });
  setDrafted(person_id);
  return NextResponse.json({ draft });
}
