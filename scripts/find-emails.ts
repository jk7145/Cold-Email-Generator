// Email-finding tool: generates candidate addresses from founder name and
// company domain, checks syntax / disposable / role / MX, optionally probes
// SMTP (SMTP_PROBE=true, weak signal), and writes email + email_status back
// into data/startups.json. A pattern match alone is never "verified".
//
// Run: npm run find:emails

import fs from "fs";
import path from "path";
import { candidateEmails, checkCandidate } from "../src/lib/emailvalidate";

const DATA = path.join(process.cwd(), "data");
const probe = process.env.SMTP_PROBE === "true";

async function main() {
  const file = path.join(DATA, "startups.json");
  const records = JSON.parse(fs.readFileSync(file, "utf8"));
  const report: any = {
    ran_at: new Date().toISOString(),
    probe,
    per_record: [] as any[],
    counts: {} as Record<string, number>,
    no_mx_domains: [] as string[],
  };

  for (const r of records) {
    const cands = candidateEmails(r.founder_name, r.domain);
    let best: { status: string; email: string; reason: string; mx: any[] } | null = null;
    const tried: any[] = [];
    for (const c of cands) {
      const res = await checkCandidate(c, { probe });
      tried.push({ email: c, status: res.status, reason: res.reason });
      if (res.status !== "invalid" && !best) best = res;
      if (res.status === "verified_mx") break;
    }
    const fallbackInvalid = best === null && cands.length > 0;
    if (best) {
      r.email = best.email;
      r.email_status = best.status;
    } else if (fallbackInvalid) {
      r.email = cands[0];
      r.email_status = "invalid";
    }
    report.per_record.push({
      id: r.id,
      company: r.company,
      domain: r.domain,
      candidates: cands,
      tried,
      chosen: r.email,
      status: r.email_status,
    });
    if (r.email_status === "invalid" && tried.some((t) => t.reason === "no MX record")) {
      report.no_mx_domains.push(r.domain);
    }
    report.counts[r.email_status] = (report.counts[r.email_status] || 0) + 1;
    console.log(`${r.company.padEnd(28)} ${r.email.padEnd(42)} ${r.email_status}`);
  }

  fs.writeFileSync(file, JSON.stringify(records, null, 2) + "\n");
  fs.writeFileSync(path.join(DATA, "email-report.json"), JSON.stringify(report, null, 2) + "\n");
  console.log("\nCounts:", JSON.stringify(report.counts));
  console.log("No-MX domains:", report.no_mx_domains.join(", ") || "none");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
