import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import type { StartupRecord } from "./types";

// In production on Render (no persistent disk), use /tmp for the DB so it
// at least works within a session. Data resets on redeploy — documented in README.
const IS_PROD = process.env.NODE_ENV === "production";
const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = IS_PROD
  ? path.join("/tmp", "proofr.db")
  : path.join(DATA_DIR, "proofr.db");

export type DB = Database.Database;

let db: Database.Database | null = null;

export function getDb(): Database.Database {
  if (db) return db;
  // Ensure /tmp exists (it always does on Linux, but just in case)
  const dbDir = path.dirname(DB_PATH);
  fs.mkdirSync(dbDir, { recursive: true });
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  migrate(db);
  return db;
}

function migrate(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      json TEXT NOT NULL,
      confirmed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS matches (
      person_id TEXT PRIMARY KEY,
      score REAL NOT NULL,
      breakdown TEXT NOT NULL,
      why_relevant TEXT NOT NULL,
      computed_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS drafts (
      person_id TEXT PRIMARY KEY,
      subject TEXT NOT NULL,
      body TEXT NOT NULL,
      claims TEXT NOT NULL,
      generated_by TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outreach (
      person_id TEXT PRIMARY KEY,
      status TEXT NOT NULL DEFAULT 'Not contacted',
      last_action TEXT,
      follow_up TEXT,
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      person_id TEXT NOT NULL,
      from_status TEXT,
      to_status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
}

export function loadStartups(): StartupRecord[] {
  const raw = fs.readFileSync(path.join(DATA_DIR, "startups.json"), "utf8");
  return JSON.parse(raw) as StartupRecord[];
}

export function loadEmbeddings(): Record<string, number[]> {
  const p = path.join(DATA_DIR, "embeddings.json");
  if (!fs.existsSync(p)) return {};
  return JSON.parse(fs.readFileSync(p, "utf8"));
}

export function getSetting(key: string): string | null {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string) {
  getDb()
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
    )
    .run(key, value);
}
