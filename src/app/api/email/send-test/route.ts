import { NextRequest, NextResponse } from "next/server";
import { sendTestEmail, testRecipient } from "@/lib/mailer";
import { getDraft, getRecord, markOutreach } from "@/lib/service";

export const runtime = "nodejs";

// The only send path in the app. `to` must equal TEST_RECIPIENT from .env;
// anything else is refused by src/lib/mailer.ts (unit-tested).
export async function POST(req: NextRequest) {
  const { person_id, subject, body } = await req.json();
  const configured = testRecipient();
  if (!configured)
    return NextResponse.json(
      { error: "TEST_RECIPIENT is not set in .env. No email can be sent." },
      { status: 400 }
    );
  const to = configured; // the UI never supplies a recipient; server decides
  const person = person_id ? getRecord(person_id) : null;
  if (!person) return NextResponse.json({ error: "Unknown person" }, { status: 404 });
  const draft = getDraft(person_id);
  const subj = subject || draft?.subject;
  const txt = body || draft?.body;
  if (!subj || !txt)
    return NextResponse.json({ error: "No subject/body to send" }, { status: 400 });
  try {
    // sendTestEmail re-runs the guard (defence in depth): only TEST_RECIPIENT
    const info = await sendTestEmail({ to, subject: subj, body: txt });
    if (person_id) markOutreach(person_id, "Test sent", "Test email sent to TEST_RECIPIENT");
    return NextResponse.json({ ok: true, ...info });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
