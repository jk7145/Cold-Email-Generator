import { NextRequest, NextResponse } from "next/server";
import { listOutreach, updateOutreach, listActivity } from "@/lib/service";
import { STATUS_ORDER } from "../../../../config/scoring";
import { loadStartups } from "@/lib/db";

export const runtime = "nodejs";

export async function GET() {
  const { rows, counts } = listOutreach();
  const records = Object.fromEntries(loadStartups().map((r) => [r.id, r]));
  const enriched = rows.map((r: any) => ({
    ...r,
    company: records[r.person_id]?.company ?? r.person_id,
    founder: records[r.person_id]?.founder_name ?? "",
    city: records[r.person_id]?.city ?? "",
    sector: records[r.person_id]?.sector ?? "",
  }));
  const activity = listActivity() as any[];
  return NextResponse.json({ rows: enriched, counts, activity, statuses: STATUS_ORDER });
}

export async function PUT(req: NextRequest) {
  const { person_id, status, follow_up, notes } = await req.json();
  if (!STATUS_ORDER.includes(status))
    return NextResponse.json({ error: "Invalid status" }, { status: 400 });
  updateOutreach(person_id, status, follow_up || null, notes || "");
  return NextResponse.json({ ok: true });
}
