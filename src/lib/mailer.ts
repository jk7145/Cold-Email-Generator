import nodemailer from "nodemailer";

// The ONLY send path in this app. Any recipient other than TEST_RECIPIENT is
// refused. There is no code path that can email a founder.

export function testRecipient(): string {
  return (process.env.TEST_RECIPIENT || "").trim().toLowerCase();
}

export function assertRecipient(to: string): string {
  const allowed = testRecipient();
  if (!allowed) {
    throw new Error(
      "TEST_RECIPIENT is not set. No email can be sent. Set it in .env to your own address."
    );
  }
  const target = (to || "").trim().toLowerCase();
  if (target !== allowed) {
    throw new Error(
      `Refused: "${to}" is not TEST_RECIPIENT ("${allowed}"). This app only sends test emails to your own address; outreach is out of scope for this assignment.`
    );
  }
  return target;
}

export function makeTransport() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  if (!host || !user || !pass) {
    throw new Error(
      "SMTP not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS in .env (free providers like Brevo or Mailtrap work)."
    );
  }
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });
}

export async function sendTestEmail(opts: {
  to: string;
  subject: string;
  body: string;
}): Promise<{ messageId: string; to: string }> {
  const to = assertRecipient(opts.to); // guard runs first, always
  const transport = makeTransport();
  const info = await transport.sendMail({
    from: process.env.SMTP_USER,
    to,
    subject: opts.subject,
    text: opts.body,
  });
  return { messageId: info.messageId, to };
}
