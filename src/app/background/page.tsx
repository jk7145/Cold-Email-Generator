"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { UserProfile } from "@/lib/types";

const QUESTIONS = [
  "Why do you want to work at an early-stage startup rather than a big company?",
  "What is one thing you have built that you are proud of, and why?",
  "What kind of team and role would let you do your best work?",
];

const EMPTY: UserProfile = {
  name: "",
  college: "",
  degree: "",
  past_roles: [],
  skills: [],
  interests: [],
  looking_for: "",
  answers: QUESTIONS.map((q) => ({ question: q, answer: "" })),
  confirmed: false,
  source: "form",
};

type ChipField = "skills" | "interests" | "past_roles";

export default function BackgroundPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [pasted, setPasted] = useState("");
  const [chips, setChips] = useState<Record<ChipField, string[]>>({
    skills: [], interests: [], past_roles: [],
  });
  const [newChip, setNewChip] = useState<Record<ChipField, string>>({
    skills: "", interests: "", past_roles: "",
  });

  useEffect(() => {
    fetch("/api/profile").then(r => r.json()).then(d => {
      // Only restore a profile the user explicitly confirmed.
      // Never pre-fill on a fresh visit — always start blank.
      if (d.profile && d.profile.confirmed) {
        setProfile(d.profile);
        setChips({
          skills: d.profile.skills || [],
          interests: d.profile.interests || [],
          past_roles: d.profile.past_roles || [],
        });
      }
    }).finally(() => setLoaded(true));
  }, []);

  function updateChips(field: ChipField, value: string[]) {
    setChips(c => ({ ...c, [field]: value }));
    setProfile(p => ({ ...p, [field]: value }));
  }

  function addChip(field: ChipField) {
    const v = (newChip[field] || "").trim();
    if (!v || chips[field].includes(v)) return;
    updateChips(field, [...chips[field], v]);
    setNewChip(n => ({ ...n, [field]: "" }));
  }

  function removeChip(field: ChipField, chip: string) {
    updateChips(field, chips[field].filter(c => c !== chip));
  }

  async function extractFromSource(formData: FormData) {
    setBusy(true); setError(""); setSuccess("");
    try {
      const res = await fetch("/api/extract", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      const p = data.profile as UserProfile;
      setProfile(prev => ({ ...prev, ...p, answers: prev.answers }));
      setChips({ skills: p.skills || [], interests: p.interests || [], past_roles: p.past_roles || [] });
      setSuccess(`Extracted ${p.skills.length} skills, ${p.interests.length} interests, ${p.past_roles.length} roles. Review and edit below.`);
    } catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return;
    const fd = new FormData(); fd.append("file", file);
    await extractFromSource(fd);
  }

  async function onExtractPasted() {
    if (pasted.trim().length < 40) { setError("Paste at least a few lines first."); return; }
    const fd = new FormData(); fd.append("text", pasted);
    await extractFromSource(fd);
  }

  function onStartFresh() {
    setProfile({ ...EMPTY, answers: QUESTIONS.map(q => ({ question: q, answer: "" })) });
    setChips({ skills: [], interests: [], past_roles: [] });
    setNewChip({ skills: "", interests: "", past_roles: "" });
    setPasted("");
    setError("");
    setSuccess("");
  }

  async function onConfirm() {
    if (!profile.name) { setError("Add your name before confirming."); return; }
    if (!chips.skills.length) { setError("Add at least one skill before confirming."); return; }
    setBusy(true); setError("");
    try {
      const payload = { ...profile, ...chips, confirmed: true };
      const res = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile: payload, confirmed: true }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      router.push("/people");
    } catch (err: any) { setError(err.message); }
    finally { setBusy(false); }
  }

  const chipMeta: { key: ChipField; label: string; placeholder: string; color: string }[] = [
    { key: "skills", label: "Technical skills", placeholder: "e.g. TypeScript, React, Node.js", color: "emerald" },
    { key: "interests", label: "Sector interests", placeholder: "e.g. DevTools, fintech, AI", color: "violet" },
    { key: "past_roles", label: "Past roles & companies", placeholder: "e.g. Intern at Razorpay", color: "blue" },
  ];

  if (!loaded) return (
    <div className="flex items-center justify-center h-full min-h-screen">
      <div className="flex items-center gap-3 text-slate-400">
        <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
        </svg>
        <span className="text-sm font-medium">Loading your profile…</span>
      </div>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto px-8 py-10">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full tracking-wide uppercase">Step 01</span>
          {profile.confirmed && (
            <button onClick={onStartFresh}
              className="text-xs text-slate-400 hover:text-rose-500 transition-colors flex items-center gap-1 ml-2">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
              </svg>
              Start fresh
            </button>
          )}
        </div>
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Add your background</h1>
        <p className="mt-2 text-slate-500 text-base">
          Upload a CV, paste text, or fill in the form. Extracted facts become editable chips — confirm to unlock ranking.
        </p>
      </div>

      {/* Upload section */}
      <div className="grid gap-4 sm:grid-cols-2 mb-6">
        {/* Upload card */}
        <label className="group relative flex flex-col items-center justify-center gap-3 p-6 rounded-2xl border-2 border-dashed border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30 cursor-pointer transition-all">
          <div className="w-12 h-12 rounded-xl bg-slate-100 group-hover:bg-emerald-100 flex items-center justify-center transition-colors">
            <svg className="w-6 h-6 text-slate-400 group-hover:text-emerald-500 transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
            </svg>
          </div>
          <div className="text-center">
            <div className="text-sm font-semibold text-slate-700 group-hover:text-emerald-700">Upload your CV</div>
            <div className="text-xs text-slate-400 mt-0.5">PDF, DOCX, or TXT</div>
          </div>
          <input type="file" accept=".pdf,.docx,.txt" onChange={onUpload} className="sr-only" disabled={busy} />
        </label>

        {/* Paste card */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 gap-3">
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.012 0 1.867.668 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25z" />
            </svg>
            <span className="text-sm font-semibold text-slate-700">Or paste CV text</span>
          </div>
          <textarea
            value={pasted} onChange={e => setPasted(e.target.value)} rows={4}
            className="w-full text-sm text-slate-700 border border-slate-200 rounded-xl p-3 resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent placeholder-slate-300"
            placeholder="Paste your CV here…"
          />
          <button onClick={onExtractPasted} disabled={busy}
            className="self-start px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-700 disabled:opacity-40 transition-colors">
            Extract facts
          </button>
        </div>
      </div>

      {/* Feedback */}
      {busy && (
        <div className="flex items-center gap-3 p-4 rounded-xl bg-blue-50 border border-blue-100 mb-5">
          <svg className="w-4 h-4 animate-spin text-blue-500 flex-shrink-0" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <span className="text-sm text-blue-700 font-medium">Extracting…</span>
        </div>
      )}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-50 border border-rose-100 mb-5">
          <svg className="w-4 h-4 text-rose-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd"/>
          </svg>
          <span className="text-sm text-rose-700">{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-100 mb-5">
          <svg className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd"/>
          </svg>
          <span className="text-sm text-emerald-700">{success}</span>
        </div>
      )}

      {/* Profile form */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-6">
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <h2 className="text-sm font-semibold text-slate-700">Your profile</h2>
          <p className="text-xs text-slate-400 mt-0.5">Review and edit extracted facts, or fill in manually.</p>
        </div>
        <div className="p-6 space-y-6">
          {/* Basic info */}
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { key: "name" as const, label: "Full name", placeholder: "Asha Rao" },
              { key: "college" as const, label: "College / University", placeholder: "IIT Madras" },
              { key: "degree" as const, label: "Degree", placeholder: "B.Tech Computer Science" },
            ].map(f => (
              <div key={f.key}>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">{f.label}</label>
                <input
                  value={profile[f.key]} onChange={e => setProfile({ ...profile, [f.key]: e.target.value })}
                  placeholder={f.placeholder}
                  className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
                />
              </div>
            ))}
          </div>

          {/* Chip fields */}
          {chipMeta.map(f => (
            <div key={f.key}>
              <label className="block text-xs font-semibold text-slate-600 mb-2">{f.label}</label>
              <div className="flex flex-wrap gap-2 mb-2 min-h-[32px]">
                {chips[f.key].map(chip => (
                  <span key={chip} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium
                    ${f.color === "emerald" ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : f.color === "violet" ? "bg-violet-50 text-violet-700 border border-violet-200"
                    : "bg-blue-50 text-blue-700 border border-blue-200"}`}>
                    {chip}
                    <button onClick={() => removeChip(f.key, chip)} className="opacity-60 hover:opacity-100 transition-opacity ml-0.5" aria-label={`Remove ${chip}`}>
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z"/>
                      </svg>
                    </button>
                  </span>
                ))}
                {chips[f.key].length === 0 && <span className="text-xs text-slate-300 italic self-center">None yet</span>}
              </div>
              <div className="flex gap-2">
                <input
                  value={newChip[f.key]} onChange={e => setNewChip(n => ({ ...n, [f.key]: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && addChip(f.key)}
                  placeholder={f.placeholder}
                  className="flex-1 text-xs border border-slate-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent placeholder-slate-300"
                />
                <button onClick={() => addChip(f.key)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 transition-colors">
                  + Add
                </button>
              </div>
            </div>
          ))}

          {/* Looking for */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1.5">What are you looking for?</label>
            <textarea
              value={profile.looking_for} onChange={e => setProfile({ ...profile, looking_for: e.target.value })}
              rows={2}
              placeholder="e.g. A founding full-stack internship at an early-stage Indian startup building developer tools."
              className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent resize-none"
            />
          </div>
        </div>
      </div>

      {/* Three questions */}
      <div className="mb-8">
        <h2 className="text-sm font-semibold text-slate-700 mb-3 flex items-center gap-2">
          <span className="w-5 h-5 rounded-full bg-violet-100 text-violet-600 text-[10px] font-bold flex items-center justify-center">3</span>
          Short questions
        </h2>
        <div className="space-y-3">
          {QUESTIONS.map((q, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5">
              <p className="text-sm font-medium text-slate-700 mb-2">{q}</p>
              <textarea
                value={profile.answers[i]?.answer || ""}
                onChange={e => { const a = [...profile.answers]; a[i] = { question: q, answer: e.target.value }; setProfile({ ...profile, answers: a }); }}
                rows={2} placeholder="Your answer…"
                className="w-full text-sm border border-slate-200 rounded-xl px-3 py-2.5 text-slate-800 placeholder-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent resize-none"
              />
            </div>
          ))}
        </div>
      </div>

      {/* CTA */}
      <button onClick={onConfirm} disabled={busy}
        className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white text-sm font-semibold shadow-lg shadow-emerald-500/25 hover:shadow-emerald-500/40 hover:scale-[1.02] active:scale-100 transition-all disabled:opacity-50 disabled:scale-100 disabled:shadow-none">
        {busy ? (
          <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        ) : (
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
          </svg>
        )}
        Confirm & rank founders
      </button>
    </div>
  );
}
