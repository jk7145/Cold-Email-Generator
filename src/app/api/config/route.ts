import { NextResponse } from "next/server";
import { testRecipient } from "@/lib/mailer";

export const runtime = "nodejs";

// Minimal config for the UI. The recipient is masked (no full address to the
// client; it is only ever used server-side).
export async function GET() {
  const r = testRecipient();
  const masked = r
    ? r.length <= 2
      ? "**"
      : r[0] + "***@" + (r.split("@")[1] || "***")
    : null;
  return NextResponse.json({ testRecipientMasked: masked, configured: !!r });
}
