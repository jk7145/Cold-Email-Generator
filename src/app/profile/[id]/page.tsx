import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getMatchFor, getProfile } from "@/lib/service";

export const dynamic = "force-dynamic";

const STATUS_STYLE: Record<string, string> = {
  verified_mx: "bg-emerald-100 text-emerald-700 border-emerald-200",
  likely_catch_all: "bg-blue-100 text-blue-700 border-blue-200",
  guessed_unverified: "bg-amber-100 text-amber-700 border-amber-200",
  invalid: "bg-rose-100 text-rose-700 border-rose-200",
  unknown: "bg-slate-100 text-slate-500 border-slate-200",
};

const FEATURE_LABEL: Record<string, string> = {
  skill_overlap: "Skill overlap",
  sector_interest_overlap: "Sector & interest",
  education_overlap: "Education",
  industry_adjacency: "Industry adjacency",
  stage_role_fit: "Stage & role fit",
  embedding_similarity: "Semantic similarity",
};

export default async function ProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProfile()?.confirmed) redirect("/background");
  const m = getMatchFor(id);
  if (!m) notFound();
  const r = m.person;
  const scorePercent = Math.round(m.score * 100);

  return (
    <div className="max-w-4xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-3">
          <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2.5 py-1 rounded-full tracking-wide uppercase">Step 03</span>
          <Link href="/people" className="text-xs text-slate-400 hover:text-slate-600 transition-colors flex items-center gap-1">
            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
            Back to People
          </Link>
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-slate-700 to-slate-900 flex items-center justify-center text-white font-bold text-2xl shadow-lg flex-shrink-0">
              {r.founder_name[0]}
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{r.founder_name}</h1>
              <p className="text-slate-500 mt-0.5">{r.founder_role} · <span className="font-medium text-slate-700">{r.company}</span> · {r.city}</p>
            </div>
          </div>
          <div className="text-right flex-shrink-0">
            <div className="text-3xl font-bold text-emerald-600">{scorePercent}</div>
            <div className="text-xs text-slate-400 font-medium">match score</div>
          </div>
        </div>
      </div>

      <div className="grid gap-5">
        {/* Company card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21" />
            </svg>
            <span className="text-sm font-semibold text-slate-700">About {r.company}</span>
          </div>
          <div className="p-6">
            <p className="text-slate-700 leading-relaxed">{r.what_company_does}</p>
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Sector", value: r.sector },
                { label: "Stage", value: r.stage },
                { label: "Founded", value: r.founded_year },
                { label: "City", value: r.city },
              ].map(d => (
                <div key={d.label} className="rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
                  <div className="text-xs text-slate-400 font-medium mb-1">{d.label}</div>
                  <div className="text-sm font-semibold text-slate-800">{d.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Founder card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
            </svg>
            <span className="text-sm font-semibold text-slate-700">Founder background</span>
          </div>
          <div className="p-6">
            <p className="text-slate-700 leading-relaxed">{r.founder_background}</p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <a href={r.founder_public_profile_url} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-600 hover:text-emerald-700 font-medium">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
                Profile page
              </a>
              <a href={r.source_url} target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-slate-500 hover:text-slate-700 font-medium">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
                Source (retrieved {r.retrieved_on})
              </a>
            </div>
          </div>
        </div>

        {/* Match breakdown */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
              </svg>
              <span className="text-sm font-semibold text-slate-700">Match breakdown</span>
            </div>
            <div className="text-xs text-slate-400">Weights in <code className="bg-slate-100 px-1.5 py-0.5 rounded">config/scoring.ts</code></div>
          </div>
          <div className="p-6 space-y-3">
            {m.breakdown.map(b => (
              <div key={b.feature}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-medium text-slate-700">{FEATURE_LABEL[b.feature] || b.feature}</span>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-slate-400">w={b.weight}</span>
                    <span className="text-sm font-bold text-slate-800 w-8 text-right">{Math.round(b.raw * 100)}</span>
                  </div>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all"
                    style={{ width: `${Math.round(b.raw * 100)}%` }} />
                </div>
                {b.evidence.length > 0 && b.evidence[0] !== "lexical fallback" && (
                  <p className="text-xs text-slate-400 mt-1 truncate">{b.evidence.slice(0, 4).join(", ")}</p>
                )}
              </div>
            ))}
            <div className="mt-4 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <p className="text-xs font-medium text-emerald-700">💡 {m.why_relevant}</p>
            </div>
          </div>
        </div>

        {/* Email card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center gap-2">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
            </svg>
            <span className="text-sm font-semibold text-slate-700">Email address</span>
          </div>
          <div className="p-6 flex items-center justify-between">
            <div>
              <p className="font-mono text-sm text-slate-700 font-medium">{r.email || "(not found)"}</p>
              <span className={`mt-2 inline-flex items-center text-xs font-medium px-2.5 py-1 rounded-full border ${STATUS_STYLE[r.email_status] || STATUS_STYLE.unknown}`}>
                {r.email_status}
              </span>
              <p className="mt-2 text-xs text-slate-400 max-w-sm">
                Pattern-generated + MX-checked. Not verified per-mailbox.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CTA */}
      <div className="mt-8">
        <Link href={`/email/${r.id}`}
          className="inline-flex items-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:scale-[1.02] active:scale-100 transition-all">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
          </svg>
          Draft an email →
        </Link>
      </div>
    </div>
  );
}
