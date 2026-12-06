"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface MatchRow {
  person_id: string;
  score: number;
  why_relevant: string;
  breakdown: { feature: string; raw: number; weight: number; contribution: number; evidence: string[] }[];
  person: {
    id: string; company: string; founder_name: string; founder_role: string;
    sector: string; stage: string; city: string; email_status: string; what_company_does: string;
  };
}

const STAGE_COLOR: Record<string, string> = {
  Early: "bg-blue-50 text-blue-700 border-blue-200",
  Growth: "bg-violet-50 text-violet-700 border-violet-200",
  Unicorn: "bg-amber-50 text-amber-700 border-amber-200",
  Public: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Bootstrapped: "bg-slate-100 text-slate-600 border-slate-200",
};

const EMAIL_COLOR: Record<string, string> = {
  verified_mx: "text-emerald-600 bg-emerald-50",
  guessed_unverified: "text-amber-600 bg-amber-50",
  invalid: "text-rose-600 bg-rose-50",
  unknown: "text-slate-500 bg-slate-100",
};

export default function PeoplePage() {
  const [rows, setRows] = useState<MatchRow[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ sector: "", stage: "", city: "" });
  const [options, setOptions] = useState<{ sectors: string[]; stages: string[]; cities: string[] }>({ sectors: [], stages: [], cities: [] });

  useEffect(() => {
    fetch("/api/match").then(async r => {
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || "Ranking failed");
      setRows(d.results);
      const uniq = (k: string) => [...new Set<string>(d.results.map((x: any) => x.person[k] as string))].sort();
      setOptions({ sectors: uniq("sector"), stages: uniq("stage"), cities: uniq("city") });
    }).catch(e => setError(e.message)).finally(() => setLoading(false));
  }, []);

  const visible = rows.filter(r =>
    (!filters.sector || r.person.sector === filters.sector) &&
    (!filters.stage || r.person.stage === filters.stage) &&
    (!filters.city || r.person.city === filters.city)
  );

  const scoreBar = (score: number) => Math.round(score * 100);

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-violet-600 bg-violet-50 px-2.5 py-1 rounded-full tracking-wide uppercase">Step 02</span>
          {!loading && <span className="text-xs text-slate-400 font-medium">{visible.length} founders</span>}
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Find the right people</h1>
        <p className="mt-2 text-slate-500 text-base">
          Ranked against your confirmed background with 6 transparent features. &ldquo;Why relevant&rdquo; uses only real matching evidence.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {([
          { key: "sector" as const, placeholder: "All sectors", opts: options.sectors },
          { key: "stage" as const, placeholder: "All stages", opts: options.stages },
          { key: "city" as const, placeholder: "All cities", opts: options.cities },
        ]).map(f => (
          <select key={f.key} value={filters[f.key]} onChange={e => setFilters({ ...filters, [f.key]: e.target.value })}
            className="text-sm border border-slate-200 bg-white rounded-xl px-3.5 py-2 text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-400 cursor-pointer">
            <option value="">{f.placeholder}</option>
            {f.opts.map(o => <option key={o} value={o}>{o}</option>)}
          </select>
        ))}
        {(filters.sector || filters.stage || filters.city) && (
          <button onClick={() => setFilters({ sector: "", stage: "", city: "" })}
            className="text-xs text-slate-500 hover:text-slate-800 underline">Clear filters</button>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-100 text-sm text-rose-700 mb-6">{error}</div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400">
          <svg className="w-8 h-8 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-sm font-medium">Ranking founders against your profile…</p>
        </div>
      )}

      {/* Table */}
      {!loading && !error && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">#</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Founder</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Company</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Stage</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Score</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Why relevant</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Email</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r, i) => (
                <tr key={r.person_id} className="border-b border-slate-50 hover:bg-slate-50/60 transition-colors group">
                  <td className="px-5 py-4 text-sm text-slate-300 font-medium">{i + 1}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-200 to-slate-300 flex items-center justify-center text-slate-600 font-bold text-sm flex-shrink-0">
                        {r.person.founder_name[0]}
                      </div>
                      <div>
                        <div className="text-sm font-semibold text-slate-800">{r.person.founder_name}</div>
                        <div className="text-xs text-slate-400">{r.person.founder_role}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <div className="text-sm font-semibold text-slate-800">{r.person.company}</div>
                    <div className="text-xs text-slate-400">{r.person.sector} · {r.person.city}</div>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full border ${STAGE_COLOR[r.person.stage] || STAGE_COLOR.Bootstrapped}`}>
                      {r.person.stage}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-emerald-400 to-teal-500 rounded-full transition-all" style={{ width: `${Math.min(100, scoreBar(r.score) * 2.5)}%` }} />
                      </div>
                      <span className="text-sm font-bold text-slate-700 tabular-nums">{scoreBar(r.score)}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 max-w-xs">
                    <p className="text-xs text-slate-500 leading-4 line-clamp-2">{r.why_relevant}</p>
                  </td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-lg ${EMAIL_COLOR[r.person.email_status] || EMAIL_COLOR.unknown}`}>
                      {r.person.email_status === "guessed_unverified" ? "guessed" : r.person.email_status}
                    </span>
                  </td>
                  <td className="px-5 py-4">
                    <Link href={`/profile/${r.person_id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 hover:text-emerald-700 opacity-0 group-hover:opacity-100 transition-opacity">
                      View
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
                      </svg>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && !loading && (
            <div className="py-16 text-center text-slate-400 text-sm">No founders match the current filters.</div>
          )}
        </div>
      )}
    </div>
  );
}
