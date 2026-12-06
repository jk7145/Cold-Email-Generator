"use client";

import { useEffect, useState } from "react";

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

export default function OutreachPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [statuses, setStatuses] = useState<string[]>([]);
  const [activity, setActivity] = useState<any[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<(Row & { follow_up: string }) | null>(null);

  function load() {
    fetch("/api/outreach")
      .then((r) => r.json())
      .then((d) => {
        setRows(d.rows);
        setCounts(d.counts);
        setStatuses(d.statuses);
        setActivity(d.activity);
      });
  }

  useEffect(load, []);

  async function save(row: Row) {
    await fetch("/api/outreach", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        person_id: row.person_id,
        status: row.status,
        follow_up: row.follow_up,
        notes: row.notes,
      }),
    });
    setEditing(null);
    setDraft(null);
    load();
  }

  function startEdit(row: Row) {
    setEditing(row.person_id);
    setDraft({ ...row, follow_up: row.follow_up || "" });  }

  return (
    <div className="max-w-6xl">
      <p className="text-xs uppercase tracking-wide text-slate-400">Step 5</p>
      <h1 className="mt-1 text-2xl font-bold">Outreach tracker</h1>

      <div className="mt-4 flex flex-wrap gap-2">
        {statuses.map((s) => (
          <span key={s} className="rounded-full bg-white border border-slate-200 px-3 py-1 text-xs">
            {s}: <b>{counts[s] || 0}</b>
          </span>
        ))}
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-100 uppercase text-slate-500">
            <tr>
              <th className="px-3 py-2">Founder</th>
              <th className="px-3 py-2">Company</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Last action</th>
              <th className="px-3 py-2">Follow-up</th>
              <th className="px-3 py-2">Notes</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {rows
              .slice()
              .sort((a, b) => (a.status === "Not contacted" ? 1 : 0) - (b.status === "Not contacted" ? 1 : 0))
              .map((row) => {
                const isEdit = editing === row.person_id;
                return (
                  <tr key={row.person_id} className="border-t border-slate-100">
                    <td className="px-3 py-2">{row.founder}</td>
                    <td className="px-3 py-2 font-medium">{row.company}</td>
                    <td className="px-3 py-2">
                      {isEdit && draft ? (
                        <select
                          value={draft.status}
                          onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                          className="rounded border p-1"
                        >
                          {statuses.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      ) : (
                        <span
                          className={
                            row.status === "Not contacted"
                              ? "rounded bg-slate-100 px-2 py-0.5"
                              : row.status === "Test sent"
                              ? "rounded bg-blue-100 px-2 py-0.5 text-blue-800"
                              : "rounded bg-emerald-100 px-2 py-0.5 text-emerald-800"
                          }
                        >
                          {row.status}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {row.last_action ? new Date(row.last_action).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-3 py-2 text-slate-500">
                      {isEdit && draft ? (
                        <input
                          type="date"
                          value={draft.follow_up}
                          onChange={(e) => setDraft({ ...draft, follow_up: e.target.value })}
                          className="rounded border p-1"
                        />
                      ) : row.follow_up ? (
                        new Date(row.follow_up).toLocaleDateString()
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-3 py-2 text-slate-600">
                      {isEdit && draft ? (
                        <input
                          value={draft.notes}
                          onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                          className="w-40 rounded border p-1"
                        />
                      ) : (
                        row.notes || "—"
                      )}
                    </td>
                    <td className="px-3 py-2">
                      {isEdit && draft ? (
                        <>
                          <button
                            onClick={() => save(draft)}
                            className="rounded bg-emerald-600 px-2 py-1 text-white"
                          >
                            Save
                          </button>{" "}
                          <button
                            onClick={() => setEditing(null)}
                            className="rounded border px-2 py-1"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button onClick={() => startEdit(row)} className="text-emerald-700 underline">
                          Edit
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-8 text-sm font-semibold">Activity log (last 200)</h2>
      <ul className="mt-3 space-y-1 text-xs text-slate-600">
        {activity.map((a) => (
          <li key={a.id} className="rounded border border-slate-100 bg-white px-3 py-1.5">
            <span className="font-mono">{new Date(a.at).toLocaleString()}</span> —{" "}
            {a.person_id}: {a.from_status ?? "(none)"} → <b>{a.to_status}</b> {a.note ? `(${a.note})` : ""}
          </li>
        ))}
        {!activity.length && <li className="text-slate-400">No status changes yet.</li>}
      </ul>
    </div>
  );
}
