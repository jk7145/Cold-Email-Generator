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
  const [generating, setGenerating] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [recipient, setRecipient] = useState<string | null>(null);
  const [person, setPerson] = useState<{ company: string; founder_name: string; city: string } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch("/api/config").then(r => r.json()).then(d => setRecipient(d.configured ? d.testRecipientMasked : null));
    fetch(`/api/email?person_id=${id}`).then(r => r.json()).then(d => {
      if (d.draft) { setDraft(d.draft); setSubject(d.draft.subject); setBody(d.draft.body); }
    });
    fetch("/api/match").then(r => r.json()).then(d => {
      if (d.results) {
        const p = d.results.find((x: any) => x.person_id === id);
        if (p) setPerson({ company: p.person.company, founder_name: p.person.founder_name, city: p.person.city });
      }
    });
  }, [id]);

  async function generate() {
    setGenerating(true); setMsg(null);
    try {
      const res = await fetch("/api/email/generate", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person_id: id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");
      setDraft(data.draft); setSubject(data.draft.subject); setBody(data.draft.body); setVerified(true);
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setGenerating(false); }
  }

  async function saveEdit() {
    setBusy(true);
    try {
      const res = await fetch("/api/email", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person_id: id, subject, body }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      setDraft(data.draft); setVerified(data.verified);
      setMsg(data.verified ? { ok: true, text: "Saved. All claims trace to record fields." } : { ok: false, text: "Saved with a warning: some edits don't trace to the record. Claims marked accordingly." });
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  }

  async function sendTest() {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch("/api/email/send-test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ person_id: id, subject, body }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      setMsg({ ok: true, text: `Test email sent to ${data.to} ✓` });
    } catch (e: any) { setMsg({ ok: false, text: e.message }); }
    finally { setBusy(false); }
  }

  async function copyEmail() {
    await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
    setCopied(true); setTimeout(() => setCopied(false), 2000);
  }

  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const wordOk = wordCount >= 100 && wordCount <= 130;
  const mailto = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="max-w-5xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full tracking-wide uppercase">Step 04</span>
          {person && (
            <Link href={`/profile/${id}`} className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
              </svg>
              Back to Profile
            </Link>
          )}
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">
          {person ? `Email to ${person.founder_name}` : "Draft email"}
        </h1>
        {person && <p className="mt-1 text-slate-500">{person.company} · {person.city}</p>}
      </div>

      {!draft && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-10 text-center">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-amber-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-slate-800 mb-2">Generate your draft</h2>
          <p className="text-slate-500 text-sm mb-6 max-w-sm mx-auto">
            A 100–130 word email built from real facts. Every claim traces to a field in the record. Template-first; Ollama if available.
          </p>
          <button onClick={generate} disabled={generating}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-white text-sm font-semibold shadow-lg shadow-amber-500/25 hover:shadow-amber-500/40 hover:scale-[1.02] transition-all disabled:opacity-50 disabled:scale-100">
            {generating ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
            )}
            {generating ? "Generating…" : "Generate draft"}
          </button>
        </div>
      )}

      {draft && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* Editor */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Subject line</span>
              </div>
              <input value={subject} onChange={e => setSubject(e.target.value)}
                className="w-full px-5 py-3.5 text-sm text-slate-800 font-medium focus:outline-none" />
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Email body</span>
                <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${wordOk ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>
                  {wordCount} words {wordOk ? "✓" : "(target 100–130)"}
                </span>
              </div>
              <textarea value={body} onChange={e => setBody(e.target.value)} rows={12}
                className="w-full px-5 py-4 font-mono text-sm text-slate-700 leading-relaxed focus:outline-none resize-none" />
            </div>

            {/* Action bar */}
            <div className="flex flex-wrap gap-2">
              <button onClick={saveEdit} disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.75V16.5L12 14.25 7.5 16.5V3.75m9 0H18A2.25 2.25 0 0120.25 6v12A2.25 2.25 0 0118 20.25H6A2.25 2.25 0 013.75 18V6A2.25 2.25 0 016 3.75h1.5m9 0h-9" />
                </svg>
                Save edits
              </button>
              <button onClick={generate} disabled={generating}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                </svg>
                Regenerate
              </button>
              <button onClick={copyEmail}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                {copied ? (
                  <svg className="w-3.5 h-3.5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                ) : (
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                  </svg>
                )}
                {copied ? "Copied!" : "Copy"}
              </button>
              <a href={mailto}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
                </svg>
                Open in mail client
              </a>
            </div>

            {/* Send buttons */}
            <div className="flex flex-wrap gap-3">
              <button onClick={sendTest} disabled={busy || !recipient}
                title={recipient ? `Sends to ${recipient} only` : "TEST_RECIPIENT not configured in .env"}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:scale-[1.02] transition-all disabled:opacity-40 disabled:scale-100 disabled:shadow-none">
                {busy ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12L3.269 3.126A59.768 59.768 0 0121.485 12 59.77 59.77 0 013.27 20.876L5.999 12zm0 0h7.5" />
                  </svg>
                )}
                Send test to me {recipient ? `(${recipient})` : ""}
              </button>
              <button disabled title="Outreach to founders is out of scope for this assignment"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 text-slate-400 text-sm font-medium cursor-not-allowed">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
                </svg>
                Send to founder (out of scope)
              </button>
            </div>

            {msg && (
              <div className={`flex items-start gap-3 p-4 rounded-xl text-sm ${msg.ok ? "bg-emerald-50 border border-emerald-100 text-emerald-700" : "bg-rose-50 border border-rose-100 text-rose-700"}`}>
                {msg.ok ? (
                  <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd"/>
                  </svg>
                )}
                {msg.text}
              </div>
            )}
          </div>

          {/* Sidebar: claim map */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="text-sm font-semibold text-slate-700">Claim-to-field map</div>
                <p className="text-xs text-slate-400 mt-0.5 leading-4">
                  Every sentence traced to its source field. No invented facts.
                </p>
              </div>
              <div className="p-4 space-y-2 max-h-96 overflow-y-auto">
                {draft.claims.map((c, i) => (
                  <div key={i} className="rounded-xl bg-slate-50 border border-slate-100 p-3">
                    <p className="text-xs text-slate-700 leading-4">{c.claim.slice(0, 100)}{c.claim.length > 100 ? "…" : ""}</p>
                    <p className="mt-1 font-mono text-[10px] text-emerald-600">↳ {c.source}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4">
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-2 h-2 rounded-full ${verified === null ? "bg-emerald-400" : verified ? "bg-emerald-400" : "bg-amber-400"}`} />
                <span className="text-xs font-semibold text-slate-700">Fact-check status</span>
              </div>
              <p className="text-xs text-slate-500 leading-4">
                {verified === null
                  ? "Template output — all claims built from record fields."
                  : verified
                  ? "All claims trace to the record."
                  : "Edit introduces unverified text — see claims marked above."}
              </p>
              <p className="text-xs text-slate-400 mt-2">Generated by: <span className="font-mono text-slate-500">{draft.generated_by}</span></p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-6">
        <Link href="/outreach" className="text-xs text-slate-400 hover:text-emerald-600 transition-colors flex items-center gap-1.5">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
          Track this in Outreach →
        </Link>
      </div>
    </div>
  );
}
