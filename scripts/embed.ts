// Computes all-MiniLM-L6-v2 embeddings for every seed record and caches them
// in data/embeddings.json (committed), so the hosted app does not need the
// model at runtime.
//
// Run: npm run embed

import fs from "fs";
import path from "path";
import { embedText } from "../src/lib/embed";

const DATA = path.join(process.cwd(), "data");

function recordSummary(r: any): string {
  return [
    r.company, r.sector, r.what_company_does, r.founder_background,
    r.founder_name, r.founder_role, r.city, r.stage,
  ].join(". ");
}

async function main() {
  const records = JSON.parse(fs.readFileSync(path.join(DATA, "startups.json"), "utf8"));
  const out: Record<string, number[]> = {};
  const failed: string[] = [];
  for (const r of records) {
    const vec = await embedText(recordSummary(r));
    if (vec) {
      out[r.id] = vec;
      console.log(`embedded ${r.id} (dim ${vec.length})`);
    } else {
      failed.push(r.id);
      console.error(`FAILED to embed ${r.id}`);
    }
  }
  fs.writeFileSync(path.join(DATA, "embeddings.json"), JSON.stringify(out) + "\n");
  if (failed.length) {
    console.error("Failed ids:", failed.join(", "));
    process.exit(1);
  }
  console.log(`Wrote ${Object.keys(out).length} embeddings.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
