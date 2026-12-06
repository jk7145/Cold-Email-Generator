// Email-finding and validation. Shared by scripts/find-emails.ts and tests.
// A pattern match alone NEVER counts as verified.

import dns from "dns/promises";

export const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com", "guerrillamail.com", "10minutemail.com", "tempmail.com",
  "yopmail.com", "trashmail.com", "sharklasers.com", "getnada.com",
  "dispostable.com", "throwawaymail.com", "maildrop.cc", "fakeinbox.com",
]);

export const ROLE_PREFIXES = new Set([
  "info", "contact", "support", "help", "admin", "administrator", "sales",
  "marketing", "hr", "careers", "jobs", "press", "pr", "media", "legal",
  "billing", "finance", "accounts", "team", "hello", "hi", "office",
  "enquiries", "inquiries", "root", "postmaster", "webmaster", "noreply",
  "no-reply", "founders", "founder", "ceo", "newsletter", "mail",
]);

const EMAIL_RE = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i;

export function syntaxValid(email: string): boolean {
  return EMAIL_RE.test(email) && email.length <= 254;
}

export function isRoleAddress(email: string): boolean {
  const local = email.split("@")[0].toLowerCase();
  return ROLE_PREFIXES.has(local);
}

export function isDisposable(email: string): boolean {
  const domain = email.split("@")[1].toLowerCase();
  return DISPOSABLE_DOMAINS.has(domain);
}

export async function hasMx(domain: string): Promise<boolean> {
  try {
    const records = await dns.resolveMx(domain);
    return records.length > 0;
  } catch {
    return false;
  }
}

export async function mxRecords(domain: string): Promise<{ exchange: string; priority: number }[]> {
  try {
    return (await dns.resolveMx(domain)).map((r) => ({
      exchange: r.exchange,
      priority: r.priority,
    }));
  } catch {
    return [];
  }
}

// Optional SMTP RCPT probe. WEAK SIGNAL: many providers accept-all or block.
// Off by default (SMTP_PROBE=true enables it).
export async function smtpProbe(
  email: string,
  mxHost: string
): Promise<"accepted" | "rejected" | "unknown" | "catch-all"> {
  const net = await import("net");
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: mxHost, port: 25, timeout: 8000 });
    let stage = 0;
    let buffer = "";
    const send = (cmd: string) => socket.write(cmd + "\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString();
      if (!buffer.endsWith("\n")) return;
      const code = parseInt(buffer.slice(0, 3), 10);
      buffer = "";
      if (stage === 0) {
        send("HELO probe.local");
        stage = 1;
      } else if (stage === 1) {
        send("MAIL FROM:<probe@localhost>");
        stage = 2;
      } else if (stage === 2) {
        send(`RCPT TO:<${email}>`);
        stage = 3;
      } else if (stage === 3) {
        const result = code >= 250 && code < 300 ? "accepted" : "rejected";
        send("QUIT");
        socket.destroy();
        resolve(result);
      }
    });
    socket.on("timeout", () => {
      socket.destroy();
      resolve("unknown");
    });
    socket.on("error", () => resolve("unknown"));
  });
}

// Candidate patterns from a founder name and a domain.
export function candidateEmails(fullName: string, domain: string): string[] {
  const clean = fullName.toLowerCase().replace(/[^a-z\s]/g, "").trim().split(/\s+/);
  if (!clean.length || !domain) return [];
  const [first, ...rest] = clean;
  const last = rest.length ? rest[rest.length - 1] : "";
  const initials = clean.map((p) => p[0]).join("");
  const cands = [
    `${first}@${domain}`,
    last ? `${first}.${last}@${domain}` : "",
    last ? `${first}${last[0]}@${domain}` : "",
    last ? `${first[0]}${last}@${domain}` : "",
    last ? `${first}_${last}@${domain}` : "",
    initials.length > 1 ? `${initials}@${domain}` : "",
  ];
  return [...new Set(cands.filter(Boolean).map((c: string) => c))];
}

export interface CheckResult {
  status: "verified_mx" | "likely_catch_all" | "guessed_unverified" | "invalid";
  email: string;
  mx: { exchange: string; priority: number }[];
  reason: string;
}

export async function checkCandidate(
  email: string,
  opts: { probe?: boolean } = {}
): Promise<CheckResult> {
  const domain = email.split("@")[1];
  if (!syntaxValid(email)) return { status: "invalid", email, mx: [], reason: "bad syntax" };
  if (isDisposable(email)) return { status: "invalid", email, mx: [], reason: "disposable domain" };
  if (isRoleAddress(email)) return { status: "invalid", email, mx: [], reason: "role address" };
  const mx = await mxRecords(domain);
  if (!mx.length) return { status: "invalid", email, mx, reason: "no MX record" };

  // Without a successful per-mailbox verification, a pattern match is a guess.
  if (opts.probe) {
    const probeResult = await smtpProbe(email, mx[0].exchange);
    if (probeResult === "accepted") return { status: "verified_mx", email, mx, reason: "SMTP RCPT accepted" };
    if (probeResult === "unknown") return { status: "likely_catch_all", email, mx, reason: "probe inconclusive (catch-all or blocked)" };
    return { status: "guessed_unverified", email, mx, reason: "MX ok, RCPT rejected (weak signal)" };
  }
  return { status: "guessed_unverified", email, mx, reason: "MX ok; mailbox not verified" };
}
