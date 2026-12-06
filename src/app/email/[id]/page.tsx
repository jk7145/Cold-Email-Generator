"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { EmailDraft } from "@/lib/types";

export default function EmailPage() {
  const { id } = useParams<{ id: string }>();
  const [draft, setDraft] = useState<EmailDraft | null>(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [verified, setVerified] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [person, setPerson] = useState<{ company: string; founder_name: string } | null>(null);

  useEffect(() => {
    fetch("/api/config")
      .then((r) => r.json())
      .then((d) => setRecipient(d.configured ? d.testRecipientMasked : null));
    fetch(`/api/email?person_id=${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.draft) {
          setDraft(d.draft);
          setSubject(d.draft.subject);
          setBody(d.draft.body);
        }
      });
    // fetch minimal person info via match API is heavy; use the outreach record
    fetch("/api/match")
      .then((r) => r.json())
      .then((d) => {
        if (d.results) {
          const p = d.results.find((x: any) => x.person_id === id);
          if (p) setPerson({ company: p.person.company, founder_name: p.person.founder_name });
        }
      });
  }, [id]);

  async function generate() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/email/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ person_id: id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      setDraft(data.draft);
      setSubject(data.draft.subject);
      setBody(data.draft.body);
      setVerified(true);
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    setBusy(true);
    try {
      const res = await fetch("/api/email", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ person_id: id, subject, body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setDraft(data.draft);
      setVerified(data.verified);
      setMsg(
        data.verified
          ? { ok: true, text: "Saved. All claims still trace to record fields." }
          : {
              ok: false,
              text: "Saved with a warning: the edit introduced text that is not in the record. Claims marked accordingly.",
            }
      );
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  async function sendTest() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/email/send-test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ person_id: id, subject, body }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      setMsg({ ok: true, text: `Test email sent to ${data.to} (message id ${data.messageId}).` });
    } catch (e: any) {
      setMsg({ ok: false, text: e.message });
    } finally {
      setBusy(false);
    }
  }

  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="max-w-4xl">
      <p className="text-xs uppercase tracking-wide text-slate-400">Step 4 — Email</p>
      <h1 className="mt-1 text-2xl font-bold">
        Draft for {person?.founder_name || "founder"} ({person?.company || "…"})
      </h1>

      {!draft && (
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
          <p className="text-sm text-slate-600">
            No draft yet. Generate one — a template first, local-LLM wording if
            Ollama is running, with every fact checked against the record.
          </p>
          <button
            onClick={generate}
            disabled={busy}
            className="mt-4 rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            Generate draft
          </button>
        </div>
      )}

      {draft && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-4">
            <label className="block text-xs">
              <span className="font-semibold">Subject</span>
              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded border border-slate-200 p-2 text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-semibold">
                Body — {wordCount} words (target 100–130)
              </span>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                rows={14}
                className="mt-1 w-full rounded border border-slate-200 p-3 font-mono text-xs leading-5"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button onClick={saveEdit} disabled={busy} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
                Save edit
              </button>
              <button onClick={generate} disabled={busy} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
                Regenerate
              </button>
              <button
                onClick={() => navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`)}
                className="rounded border border-slate-300 px-3 py-1.5 text-xs"
              >
                Copy
              </button>
              <a href={mailto} className="rounded border border-slate-300 px-3 py-1.5 text-xs">
                Open in mail client
              </a>
              <button
                onClick={sendTest}
                disabled={busy || !recipient}
                title={recipient ? `Sends only to ${recipient}` : "TEST_RECIPIENT not configured"}
                className="rounded bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-40"
              >
                Send test to me {recipient ? `(${recipient})` : "(not configured)"}
              </button>
              <button
                disabled
                title="Outreach is out of scope for this assignment"
                className="cursor-not-allowed rounded bg-slate-200 px-3 py-1.5 text-xs text-slate-400"
              >
                Send to founder (out of scope)
              </button>
            </div>
            {msg && (
              <p className={`rounded p-3 text-xs ${msg.ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"}`}>
                {msg.text}
              </p>
            )}
          </div>

          <aside className="space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <h2 className="text-xs font-semibold">Claim-to-field map</h2>
              <p className="mt-1 text-[10px] text-slate-500">
                Every line is either traced to a field or marked as
                greeting text with no factual claim. Edit carefully — the
                checker re-verifies on save.
              </p>
              <ul className="mt-3 space-y-2">
                {draft.claims.map((c, i) => (
                  <li key={i} className="rounded border border-slate-100 bg-slate-50 p-2">
                    <p className="text-[11px] leading-4 text-slate-700">{c.claim}</p>
                    <p className="mt-1 font-mono text-[10px] text-emerald-700">↳ {c.source}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-lg border border-slate-200 bg-white p-4 text-[11px] text-slate-600">
              <p>Generated by: <span className="font-mono">{draft.generated_by}</span></p>
              <p className="mt-1">
                Fact-check:{" "}
                {verified === null ? "template output, all claims built from record fields" : verified ? "all claims trace to the record" : "edit contains unverified text — see messages"}
              </p>
              <p className="mt-1">
                Banned: flattery without a fact, invented shared history,
                unverified numbers. The LLM (if any) only sees structured
                facts; anything it invents fails verification and the template
                is used instead.
              </p>
            </div>
          </aside>
        </div>
      )}

      <Link href="/outreach" className="mt-8 inline-block text-xs text-emerald-700 underline">
        Track this in Outreach →
      </Link>
    </div>
  );
}
