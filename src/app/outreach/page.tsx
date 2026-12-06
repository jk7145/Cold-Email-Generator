"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface Row {
  person_id: string;
  company: string;
  founder: string;
  sector: string;
  status: string;
  last_action: string | null;
  follow_up: string | null;
  notes: string;
}

const STATUS_COLOR: Record<string, string> = {
  "Not contacted": "bg-slate-100 text-slate-500",
  "Drafted": "bg-blue-50 text-blue-600",
  "Test sent": "bg-violet-50 text-violet-600",
  "Sent": "bg-amber-50 text-amber-700",
  "Replied": "bg-emerald-50 text-emerald-700",
  "Meeting": "bg-teal-50 text-teal-700",
  "Closed": "bg-slate-100 text-slate-700 font-semibold",
};

export default function OutreachPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [statuses, setStatuses] = useState<string[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<(Row & { follow_up: string }) | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  function load() {
    fetch("/api/outreach").then(r => r.json()).then(d => {
      setRows(d.rows); setCounts(d.counts); setStatuses(d.statuses); setActivity(d.activity);
    }).finally(() => setLoading(false));
  }
  useEffect(load, []);

  async function save(row: Row & { follow_up: string }) {
    await fetch("/api/outreach", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person_id: row.person_id, status: row.status, follow_up: row.follow_up, notes: row.notes }) });
    setEditing(null); setDraft(null); load();
  }

  const visible = rows
    .filter(r => !search || r.company.toLowerCase().includes(search.toLowerCase()) || r.founder.toLowerCase().includes(search.toLowerCase()))
    .filter(r => !filterStatus || r.status === filterStatus)
    .sort((a, b) => {
      const order = ["Replied", "Meeting", "Sent", "Test sent", "Drafted", "Not contacted", "Closed"];
      return order.indexOf(a.status) - order.indexOf(b.status);
    });

  const activeCount = rows.filter(r => !["Not contacted", "Closed"].includes(r.status)).length;

  return (
    <div className="max-w-6xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-teal-600 bg-teal-50 px-2.5 py-1 rounded-full tracking-wide uppercase">Step 05</span>
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Outreach tracker</h1>
        <p className="mt-2 text-slate-500">Track your status for each founder. Every change is logged.</p>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-8">
        {statuses.map(s => (
          <button key={s} onClick={() => setFilterStatus(filterStatus === s ? "" : s)}
            className={`rounded-2xl border p-3 text-left transition-all hover:scale-[1.02] ${filterStatus === s ? "border-emerald-300 bg-emerald-50 shadow-sm" : "border-slate-200 bg-white hover:border-slate-300"}`}>
            <div className="text-xl font-bold text-slate-800">{counts[s] || 0}</div>
            <div className={`text-xs font-medium mt-0.5 truncate px-2 py-0.5 rounded-full inline-block ${STATUS_COLOR[s] || "text-slate-500"}`}>{s}</div>
          </button>
        ))}
      </div>

      {/* Search & filter */}
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <div className="relative flex-1 min-w-48">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by founder or company…"
            className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-400" />
        </div>
        {filterStatus && (
          <button onClick={() => setFilterStatus("")} className="text-xs text-slate-500 hover:text-slate-800 underline">Clear filter</button>
        )}
        <span className="text-xs text-slate-400 ml-auto">{activeCount} active</span>
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex justify-center py-16 text-slate-400">
          <svg className="w-6 h-6 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-10">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80">
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Founder</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Company</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Last action</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Follow-up</th>
                <th className="px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Notes</th>
                <th className="px-5 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {visible.map(row => {
                const isEdit = editing === row.person_id;
                return (
                  <tr key={row.person_id} className="border-b border-slate-50 hover:bg-slate-50/40 transition-colors group">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500 flex-shrink-0">
                          {row.founder?.[0] || "?"}
                        </div>
                        <div className="text-sm font-medium text-slate-800">{row.founder}</div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-sm font-medium text-slate-800">{row.company}</div>
                      <div className="text-xs text-slate-400">{row.sector}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      {isEdit && draft ? (
                        <select value={draft.status} onChange={e => setDraft({ ...draft, status: e.target.value })}
                          className="text-sm border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400">
                          {statuses.map(s => <option key={s}>{s}</option>)}
                        </select>
                      ) : (
                        <span className={`inline-block text-xs font-medium px-2.5 py-1 rounded-full ${STATUS_COLOR[row.status] || "bg-slate-100 text-slate-500"}`}>
                          {row.status}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-400">
                      {row.last_action ? new Date(row.last_action).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      {isEdit && draft ? (
                        <input type="date" value={draft.follow_up} onChange={e => setDraft({ ...draft, follow_up: e.target.value })}
                          className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400" />
                      ) : (
                        <span className="text-xs text-slate-400">
                          {row.follow_up ? new Date(row.follow_up).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {isEdit && draft ? (
                        <input value={draft.notes} onChange={e => setDraft({ ...draft, notes: e.target.value })}
                          className="w-36 text-xs border border-slate-200 rounded-lg px-2 py-1.5 focus:outline-none focus:ring-2 focus:ring-emerald-400" placeholder="Add note…" />
                      ) : (
                        <span className="text-xs text-slate-500 truncate max-w-[120px] block">{row.notes || "—"}</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {isEdit && draft ? (
                        <div className="flex items-center gap-2">
                          <button onClick={() => save(draft)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 text-white text-xs font-semibold hover:bg-emerald-600 transition-colors">Save</button>
                          <button onClick={() => { setEditing(null); setDraft(null); }}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 transition-colors">Cancel</button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button onClick={() => { setEditing(row.person_id); setDraft({ ...row, follow_up: row.follow_up || "" }); }}
                            className="text-xs font-medium text-emerald-600 hover:text-emerald-700">Edit</button>
                          <Link href={`/email/${row.person_id}`} className="text-xs text-slate-400 hover:text-slate-600">Email →</Link>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Activity log */}
      <div>
        <h2 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
          <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Activity log
          <span className="text-xs text-slate-400 font-normal">({activity.length} events)</span>
        </h2>
        <div className="space-y-1.5">
          {activity.slice(0, 20).map((a: any) => (
            <div key={a.id} className="flex items-center gap-3 px-4 py-2.5 rounded-xl bg-white border border-slate-100 text-xs">
              <span className="text-slate-300 font-mono flex-shrink-0 w-28">{new Date(a.at).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="text-slate-500 flex-shrink-0 font-medium">{a.person_id}</span>
              <span className="text-slate-300">→</span>
              <span className={`px-2 py-0.5 rounded-full font-medium ${STATUS_COLOR[a.to_status] || "bg-slate-100 text-slate-500"}`}>{a.to_status}</span>
              {a.note && <span className="text-slate-400 ml-1 italic truncate">{a.note}</span>}
            </div>
          ))}
          {activity.length === 0 && <p className="text-sm text-slate-400 py-4 text-center">No status changes yet. Generate and send a draft to start tracking.</p>}
        </div>
      </div>
    </div>
  );
}
