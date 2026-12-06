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

export default function BackgroundPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile>(EMPTY);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [pasted, setPasted] = useState("");
  const [chips, setChips] = useState<Record<string, string[]>>({
    skills: [],
    interests: [],
    past_roles: [],
  });
  const [newChip, setNewChip] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((d) => {
        if (d.profile) {
          setProfile(d.profile);
          setChips({
            skills: d.profile.skills || [],
            interests: d.profile.interests || [],
            past_roles: d.profile.past_roles || [],
          });
        }
      })
      .finally(() => setLoaded(true));
  }, []);

  function updateChipField(field: "skills" | "interests" | "past_roles", value: string[]) {
    setChips((c: Record<string, string[]>) => ({ ...c, [field]: value }));
    setProfile((p) => ({ ...p, [field]: value }));
  }

  function addChip(field: "skills" | "interests" | "past_roles") {
    const v = (newChip[field] || "").trim();
    if (!v) return;
    if (!chips[field].includes(v)) updateChipField(field, [...chips[field], v]);
    setNewChip((n) => ({ ...n, [field]: "" }));
  }

  function removeChip(field: "skills" | "interests" | "past_roles", chip: string) {
    updateChipField(
      field,
      chips[field].filter((c) => c !== chip)
    );
  }

  async function onUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setError("");
    const fd = new FormData();
    fd.append("file", file);
    if (pasted) fd.append("text", pasted);
    try {
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      const p = data.profile as UserProfile;
      setProfile((prev) => ({ ...prev, ...p, answers: prev.answers }));
      setChips({
        skills: p.skills || [],
        interests: p.interests || [],
        past_roles: p.past_roles || [],
      });
      if (!p.skills.length && !p.interests.length && !p.past_roles.length)
        setError("Extracted almost nothing — please fill the form or add chips manually.");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onExtractPasted() {
    if (pasted.trim().length < 40) {
      setError("Paste at least a few lines of your CV first.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("text", pasted);
      const res = await fetch("/api/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");
      const p = data.profile as UserProfile;
      setProfile((prev) => ({ ...prev, ...p, answers: prev.answers }));
      setChips({
        skills: p.skills || [],
        interests: p.interests || [],
        past_roles: p.past_roles || [],
      });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function onConfirm() {
    if (!profile.name || !chips.skills.length) {
      setError("At least a name and one skill are needed before ranking.");
      return;
    }
    setBusy(true);
    try {
      const payload = { ...profile, ...chips, confirmed: true };
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profile: payload, confirmed: true }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Save failed");
      router.push("/people");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const chipFields: { key: "skills" | "interests" | "past_roles"; label: string; hint: string }[] = [
    { key: "skills", label: "Skills", hint: "e.g. TypeScript, React, Node.js" },
    { key: "interests", label: "Interests", hint: "e.g. DevTools, fintech, AI" },
    { key: "past_roles", label: "Past roles / companies", hint: "e.g. Intern at Flipkart" },
  ];

  if (!loaded) return <p className="text-slate-500">Loading…</p>;

  return (
    <div className="max-w-3xl">
      <h1 className="text-2xl font-bold">Step 1 — Add your background</h1>
      <p className="mt-2 text-sm text-slate-600">
        Upload a CV (PDF/DOCX), paste text, or fill the form. Extracted facts
        become editable chips — confirm them to unlock ranking.
      </p>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold">Upload CV</h2>
          <input
            type="file"
            accept=".pdf,.docx,.txt"
            onChange={onUpload}
            className="mt-3 w-full text-xs"
            disabled={busy}
          />
          <p className="mt-2 text-[11px] text-slate-500">
            pdf-parse for PDFs, mammoth for DOCX, keyword rules + optional local
            LLM (Ollama) for structuring.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold">Or paste CV text</h2>
          <textarea
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            rows={5}
            className="mt-2 w-full rounded border border-slate-200 p-2 text-xs"
            placeholder="Paste your CV here…"
          />
          <button
            onClick={onExtractPasted}
            disabled={busy}
            className="mt-2 rounded bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            Extract facts
          </button>
        </div>
      </section>

      {error && (
        <p className="mt-4 rounded bg-rose-50 p-3 text-sm text-rose-700">{error}</p>
      )}
      {busy && <p className="mt-4 text-sm text-slate-500">Working…</p>}

      <section className="mt-8 space-y-5 rounded-lg border border-slate-200 bg-white p-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <label className="text-xs">
            <span className="font-semibold">Name</span>
            <input
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              className="mt-1 w-full rounded border border-slate-200 p-2"
            />
          </label>
          <label className="text-xs">
            <span className="font-semibold">College</span>
            <input
              value={profile.college}
              onChange={(e) => setProfile({ ...profile, college: e.target.value })}
              className="mt-1 w-full rounded border border-slate-200 p-2"
            />
          </label>
          <label className="text-xs">
            <span className="font-semibold">Degree</span>
            <input
              value={profile.degree}
              onChange={(e) => setProfile({ ...profile, degree: e.target.value })}
              className="mt-1 w-full rounded border border-slate-200 p-2"
            />
          </label>
        </div>

        {chipFields.map((f) => (
          <div key={f.key}>
            <span className="text-xs font-semibold">{f.label}</span>
            <div className="mt-2 flex flex-wrap gap-2">
              {chips[f.key].map((chip) => (
                <span
                  key={chip}
                  className="flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs text-emerald-900"
                >
                  {chip}
                  <button
                    onClick={() => removeChip(f.key, chip)}
                    className="text-emerald-500 hover:text-emerald-800"
                    aria-label={`Remove ${chip}`}
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input
                value={newChip[f.key] || ""}
                onChange={(e) => setNewChip((n) => ({ ...n, [f.key]: e.target.value }))}
                onKeyDown={(e) => e.key === "Enter" && addChip(f.key)}
                placeholder={f.hint}
                className="w-64 rounded border border-slate-200 p-2 text-xs"
              />
              <button
                onClick={() => addChip(f.key)}
                className="rounded border border-slate-300 px-2 text-xs"
              >
                Add
              </button>
            </div>
          </div>
        ))}

        <label className="block text-xs">
          <span className="font-semibold">What are you looking for?</span>
          <textarea
            value={profile.looking_for}
            onChange={(e) => setProfile({ ...profile, looking_for: e.target.value })}
            rows={2}
            className="mt-1 w-full rounded border border-slate-200 p-2"
            placeholder="e.g. A founding full-stack internship at an early-stage Indian startup building developer tools."
          />
        </label>
      </section>

      <section className="mt-6 space-y-4">
        <h2 className="text-sm font-semibold">Three short questions</h2>
        {QUESTIONS.map((q, i) => (
          <div key={i} className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-700">{q}</p>
            <textarea
              value={profile.answers[i]?.answer || ""}
              onChange={(e) => {
                const answers = [...profile.answers];
                answers[i] = { question: q, answer: e.target.value };
                setProfile({ ...profile, answers });
              }}
              rows={2}
              className="mt-2 w-full rounded border border-slate-200 p-2 text-xs"
            />
          </div>
        ))}
      </section>

      <button
        onClick={onConfirm}
        disabled={busy}
        className="mt-6 rounded-md bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        Confirm background and rank founders →
      </button>
    </div>
  );
}
