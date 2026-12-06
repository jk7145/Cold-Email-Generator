import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getMatchFor, getProfile } from "@/lib/service";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  verified_mx: "bg-emerald-100 text-emerald-800",
  likely_catch_all: "bg-blue-100 text-blue-800",
  guessed_unverified: "bg-amber-100 text-amber-800",
  invalid: "bg-rose-100 text-rose-800",
  unknown: "bg-slate-100 text-slate-600",
};

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProfile()?.confirmed) redirect("/background");
  const m = getMatchFor(id);
  if (!m) notFound();
  const r = m.person;

  return (
    <div className="max-w-3xl">
      <p className="text-xs uppercase tracking-wide text-slate-400">Step 3 — Profile</p>
      <h1 className="mt-1 text-2xl font-bold">{r.founder_name}</h1>
      <p className="text-sm text-slate-600">
        {r.founder_role} · {r.company} · {r.city}
      </p>

      <div className="mt-6 grid gap-6">
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">What the company does</h2>
          <p className="mt-2 text-sm text-slate-700">{r.what_company_does}</p>
          <dl className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-600 sm:grid-cols-4">
            <div>
              <dt className="text-slate-400">Sector</dt>
              <dd>{r.sector}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Stage</dt>
              <dd>{r.stage}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Founded</dt>
              <dd>{r.founded_year}</dd>
            </div>
            <div>
              <dt className="text-slate-400">City</dt>
              <dd>{r.city}</dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Founder background</h2>
          <p className="mt-2 text-sm text-slate-700">{r.founder_background}</p>
          <p className="mt-3 text-xs text-slate-500">
            Public page:{" "}
            <a href={r.founder_public_profile_url} className="text-emerald-700 underline" target="_blank" rel="noreferrer">
              {r.founder_public_profile_url}
            </a>
            {" · "}
            Source:{" "}
            <a href={r.source_url} className="text-emerald-700 underline" target="_blank" rel="noreferrer">
              {r.source_url}
            </a>{" "}
            (retrieved {r.retrieved_on})
          </p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Match breakdown</h2>
          <p className="mt-1 text-xs text-slate-500">
            Total score {(m.score * 100).toFixed(1)} — weighted sum, weights in config/scoring.ts
          </p>
          <table className="mt-3 w-full text-left text-xs">
            <thead className="text-slate-400">
              <tr>
                <th className="py-1">Feature</th>
                <th className="py-1">Raw</th>
                <th className="py-1">Weight</th>
                <th className="py-1">Contribution</th>
                <th className="py-1">Evidence</th>
              </tr>
            </thead>
            <tbody>
              {m.breakdown.map((b) => (
                <tr key={b.feature} className="border-t border-slate-100">
                  <td className="py-1 pr-2 font-mono">{b.feature}</td>
                  <td className="py-1">{b.raw.toFixed(2)}</td>
                  <td className="py-1">{b.weight}</td>
                  <td className="py-1">{b.contribution.toFixed(3)}</td>
                  <td className="py-1 text-slate-600">
                    {b.evidence.length ? b.evidence.join(", ").slice(0, 80) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 rounded bg-emerald-50 p-2 text-xs text-emerald-900">
            Why relevant: {m.why_relevant}
          </p>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold">Email</h2>
          <p className="mt-2 font-mono text-sm">{r.email || "(none)"}</p>
          <span className={`mt-2 inline-block rounded px-2 py-0.5 text-xs ${STATUS_STYLE[r.email_status] || STATUS_STYLE.unknown}`}>
            {r.email_status}
          </span>
          <p className="mt-2 text-[11px] text-slate-500">
            Pattern-generated and MX-checked only. A pattern match is never
            &ldquo;verified&rdquo;; verified_mx requires a per-mailbox check this
            dataset has not run.
          </p>
        </section>
      </div>

      <Link
        href={`/email/${r.id}`}
        className="mt-6 inline-block rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
      >
        Draft an email →
      </Link>
    </div>
  );
}
