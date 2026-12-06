"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface MatchRow {
  person_id: string;
  score: number;
  why_relevant: string;
  breakdown: { feature: string; raw: number; weight: number; contribution: number; evidence: string[] }[];
  person: {
    id: string;
    company: string;
    founder_name: string;
    founder_role: string;
    sector: string;
    stage: string;
    city: string;
    email_status: string;
  };
}

export default function PeoplePage() {
  const [rows, setRows] = useState<MatchRow[]>([]);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState({ sector: "", stage: "", city: "" });
  const [options, setOptions] = useState<{ sectors: string[]; stages: string[]; cities: string[] }>({
    sectors: [],
    stages: [],
    cities: [],
  });

  useEffect(() => {
    fetch("/api/match")
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Ranking failed");
        setRows(d.results);
        const uniq = (k: string) =>
          [...new Set<string>(d.results.map((x: any) => x.person[k] as string))].sort();
        setOptions({
          sectors: uniq("sector"),
          stages: uniq("stage"),
          cities: uniq("city"),
        });
      })
      .catch((e) => setError(e.message));
  }, []);

  const visible = rows.filter(
    (r) =>
      (!filters.sector || r.person.sector === filters.sector) &&
      (!filters.stage || r.person.stage === filters.stage) &&
      (!filters.city || r.person.city === filters.city)
  );

  return (
    <div className="max-w-5xl">
      <h1 className="text-2xl font-bold">Step 2 — Find the right people</h1>
      <p className="mt-2 text-sm text-slate-600">
        Ranked against your confirmed background with transparent features
        (weights in <code>config/scoring.ts</code>). &ldquo;Why relevant&rdquo; uses only real
        overlapping features.
      </p>

      <div className="mt-4 flex flex-wrap gap-3">
        {(["sector", "stage", "city"] as const).map((k) => {
          const opts = k === "sector" ? options.sectors : k === "stage" ? options.stages : options.cities;
          return (
          <select
            key={k}
            value={filters[k]}
            onChange={(e) => setFilters({ ...filters, [k]: e.target.value })}
            className="rounded border border-slate-200 bg-white px-2 py-1.5 text-xs"
          >
            <option value="">{k === "sector" ? "All sectors" : k === "stage" ? "All stages" : "All cities"}</option>
            {opts.map((o: string) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
          );
        })}
      </div>

      {error && <p className="mt-4 rounded bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {!rows.length && !error && <p className="mt-8 text-sm text-slate-500">Ranking…</p>}

      <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-100 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-2">Founder</th>
              <th className="px-4 py-2">Company</th>
              <th className="px-4 py-2">Sector / Stage / City</th>
              <th className="px-4 py-2">Score</th>
              <th className="px-4 py-2">Why relevant</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {visible.map((r) => (
              <tr key={r.person_id} className="border-t border-slate-100 hover:bg-emerald-50/40">
                <td className="px-4 py-2">
                  <div className="font-medium">{r.person.founder_name}</div>
                  <div className="text-xs text-slate-500">{r.person.founder_role}</div>
                </td>
                <td className="px-4 py-2 font-medium">{r.person.company}</td>
                <td className="px-4 py-2 text-xs">
                  {r.person.sector} · {r.person.stage} · {r.person.city}
                </td>
                <td className="px-4 py-2 font-mono text-xs">{(r.score * 100).toFixed(1)}</td>
                <td className="max-w-xs px-4 py-2 text-xs text-slate-600">{r.why_relevant}</td>
                <td className="px-4 py-2 text-xs">
                  <span
                    className={
                      r.person.email_status === "verified_mx"
                        ? "rounded bg-emerald-100 px-2 py-0.5 text-emerald-800"
                        : r.person.email_status === "guessed_unverified"
                        ? "rounded bg-amber-100 px-2 py-0.5 text-amber-800"
                        : "rounded bg-slate-100 px-2 py-0.5 text-slate-600"
                    }
                  >
                    {r.person.email_status}
                  </span>
                </td>
                <td className="px-4 py-2 text-xs">
                  <Link href={`/profile/${r.person_id}`} className="text-emerald-700 underline">
                    Open →
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
