// Server-side service layer: everything the UI needs, over the DB + seed JSON.
import { getDb, loadStartups, loadEmbeddings, setSetting, getSetting } from "./db";
import { rankFounders } from "./scoring";
import { getEmbeddingFn } from "./embed";
import { generateDraft } from "./emailgen";
import type { EmailDraft, MatchResult, StartupRecord, UserProfile } from "./types";
import { STATUS_ORDER } from "../../config/scoring";

export function getProfile(): UserProfile | null {
  const row = getDb().prepare("SELECT json, confirmed_at FROM profile WHERE id = 1").get() as
    | { json: string; confirmed_at: string | null }
    | undefined;
  if (!row) return null;
  const p = JSON.parse(row.json) as UserProfile;
  p.confirmed = !!row.confirmed_at;
  return p;
}

export function saveProfile(profile: UserProfile, confirmed: boolean) {
  const db = getDb();
  const json = JSON.stringify({ ...profile, confirmed });
  db.prepare(
    "INSERT INTO profile (id, json, confirmed_at) VALUES (1, ?, ?) " +
      "ON CONFLICT(id) DO UPDATE SET json = excluded.json, confirmed_at = excluded.confirmed_at"
  ).run(json, confirmed ? new Date().toISOString() : null);
}

export function ensureOutreachRows() {
  const db = getDb();
  const ins = db.prepare(
    "INSERT OR IGNORE INTO outreach (person_id, status, updated_at) VALUES (?, 'Not contacted', ?)"
  );
  const now = new Date().toISOString();
  for (const r of loadStartups()) ins.run(r.id, now);
}

export async function computeMatches(profile: UserProfile): Promise<MatchResult[]> {
  const records = loadStartups();
  const embeddings = loadEmbeddings();
  const embed = await getEmbeddingFn();
  const results = await rankFounders(profile, records, embeddings, embed ?? undefined);
  const db = getDb();
  const ins = db.prepare(
    "INSERT INTO matches (person_id, score, breakdown, why_relevant, computed_at) VALUES (?, ?, ?, ?, ?) " +
      "ON CONFLICT(person_id) DO UPDATE SET score = excluded.score, breakdown = excluded.breakdown, why_relevant = excluded.why_relevant, computed_at = excluded.computed_at"
  );
  const now = new Date().toISOString();
  for (const m of results)
    ins.run(m.person.id, m.score, JSON.stringify(m.breakdown), m.why_relevant, now);
  return results;
}

export function getStoredMatches(): { person_id: string; score: number; breakdown: any; why_relevant: string }[] {
  const db = getDb();
  const rows = db
    .prepare("SELECT person_id, score, breakdown, why_relevant FROM matches ORDER BY score DESC")
    .all() as any[];
  return rows.map((r) => ({ ...r, breakdown: JSON.parse(r.breakdown) }));
}

export function getRecord(id: string): StartupRecord | undefined {
  return loadStartups().find((r) => r.id === id);
}

export function getMatchFor(id: string): MatchResult | null {
  const db = getDb();
  const row = db.prepare("SELECT * FROM matches WHERE person_id = ?").get(id) as any;
  const rec = getRecord(id);
  if (!row || !rec) return null;
  return {
    person: rec,
    score: row.score,
    breakdown: JSON.parse(row.breakdown),
    why_relevant: row.why_relevant,
  };
}

export async function makeDraft(personId: string): Promise<EmailDraft | null> {
  const profile = getProfile();
  const match = getMatchFor(personId);
  if (!profile || !match) return null;
  const draft = await generateDraft(profile, match);
  saveDraft(draft);
  return draft;
}

export function saveDraft(draft: EmailDraft) {
  getDb()
    .prepare(
      "INSERT INTO drafts (person_id, subject, body, claims, generated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?) " +
        "ON CONFLICT(person_id) DO UPDATE SET subject = excluded.subject, body = excluded.body, claims = excluded.claims, generated_by = excluded.generated_by, updated_at = excluded.updated_at"
    )
    .run(
      draft.person_id,
      draft.subject,
      draft.body,
      JSON.stringify(draft.claims),
      draft.generated_by,
      new Date().toISOString()
    );
}

export function getDraft(personId: string): EmailDraft | null {
  const row = getDb().prepare("SELECT * FROM drafts WHERE person_id = ?").get(personId) as any;
  if (!row) return null;
  return {
    person_id: personId,
    subject: row.subject,
    body: row.body,
    claims: JSON.parse(row.claims),
    generated_by: row.generated_by,
    word_count: row.body.split(/\s+/).filter(Boolean).length,
  };
}

export function markOutreach(personId: string, toStatus: string, note = "") {
  const db = getDb();
  const row = db.prepare("SELECT status FROM outreach WHERE person_id = ?").get(personId) as
    | { status: string }
    | undefined;
  const from = row ? row.status : null;
  db.prepare(
    "INSERT INTO outreach (person_id, status, last_action, updated_at) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(person_id) DO UPDATE SET status = excluded.status, last_action = excluded.last_action, updated_at = excluded.updated_at"
  ).run(personId, toStatus, new Date().toISOString(), new Date().toISOString());
  db.prepare(
    "INSERT INTO activity (person_id, from_status, to_status, note, at) VALUES (?, ?, ?, ?, ?)"
  ).run(personId, from, toStatus, note, new Date().toISOString());
}

export function setDrafted(personId: string) {
  const cur = getOutreachRow(personId);
  if (!cur || cur.status === "Not contacted") {
    markOutreach(personId, "Drafted", "Draft generated");
  }
}

export function getOutreachRow(personId: string) {
  return (
    (getDb().prepare("SELECT * FROM outreach WHERE person_id = ?").get(personId) as any) ?? null
  );
}

export function listOutreach() {
  ensureOutreachRows();
  const db = getDb();
  const rows = db.prepare("SELECT * FROM outreach ORDER BY person_id").all() as any[];
  const counts: Record<string, number> = {};
  for (const s of STATUS_ORDER) counts[s] = 0;
  for (const r of rows) counts[r.status] = (counts[r.status] || 0) + 1;
  return { rows, counts };
}

export function updateOutreach(
  personId: string,
  status: string,
  followUp: string | null,
  notes: string
) {
  const db = getDb();
  const row = db.prepare("SELECT status FROM outreach WHERE person_id = ?").get(personId) as
    | { status: string }
    | undefined;
  const from = row ? row.status : null;
  db.prepare(
    "UPDATE outreach SET status = ?, follow_up = ?, notes = ?, updated_at = ? WHERE person_id = ?"
  ).run(status, followUp, notes, new Date().toISOString(), personId);
  if (from !== status)
    db.prepare(
      "INSERT INTO activity (person_id, from_status, to_status, note, at) VALUES (?, ?, ?, 'manual update', ?)"
    ).run(personId, from, status, new Date().toISOString());
}

export function listActivity(personId?: string) {
  const db = getDb();
  if (personId)
    return db
      .prepare("SELECT * FROM activity WHERE person_id = ? ORDER BY at DESC")
      .all(personId);
  return db.prepare("SELECT * FROM activity ORDER BY at DESC LIMIT 200").all();
}

export { setSetting, getSetting };
