import { describe, expect, it } from "vitest";
import { rankFounders } from "../src/lib/scoring";
import { SCORING_WEIGHTS } from "../config/scoring";
import type { StartupRecord, UserProfile } from "../src/lib/types";

const profile: UserProfile = {
  name: "Asha Rao",
  college: "IIT Madras",
  degree: "B.Tech Computer Science",
  past_roles: ["Intern at Razorpay"],
  skills: ["typescript", "react", "node.js"],
  interests: ["devtools", "fintech"],
  looking_for: "A founding full-stack internship at an early-stage startup",
  answers: [],
  confirmed: true,
  source: "form",
};

function rec(partial: Partial<StartupRecord>): StartupRecord {
  return {
    id: partial.id || "test",
    company: "Testly",
    website: "https://testly.example",
    domain: "testly.example",
    sector: "DevTools",
    stage: "Early",
    city: "Bengaluru",
    founded_year: 2020,
    founder_name: "Ravi Kumar",
    founder_role: "Co-founder & CTO",
    founder_public_profile_url: "https://testly.example",
    founder_background: "IIT Madras alumnus; builds TypeScript and React developer tools with Node.js services.",
    what_company_does: "A devtools platform for TypeScript teams.",
    source_url: "https://testly.example",
    retrieved_on: "2026-12-06",
    email: "",
    email_status: "unknown",
    ...partial,
  };
}

const records: StartupRecord[] = [
  // strongly matching: IIT Madras CTO, devtools, TS/React/Node in text
  rec({
    id: "strong",
    founder_background:
      "IIT Madras alumnus; builds TypeScript and React developer tools on Node.js.",
  }),
  // weakly matching: consumer company, unrelated text
  rec({
    id: "weak",
    company: "FruitKart",
    sector: "Consumer",
    stage: "Unicorn",
    city: "Mumbai",
    founder_role: "Co-founder & CEO",
    founder_background: "Retail background; sells fruit online.",
    what_company_does: "An online fruit store.",
  }),
];

describe("ranking", () => {
  it("orders the strong match above the weak match", async () => {
    const results = await rankFounders(profile, records, {}, undefined);
    const ids = results.map((r) => r.person.id);
    expect(ids.indexOf("strong")).toBeLessThan(ids.indexOf("weak"));
    expect(results[0].score).toBeGreaterThan(results[1].score);
  });

  it("per-feature contributions sum exactly to the score", async () => {
    const results = await rankFounders(profile, records, {}, undefined);
    for (const r of results) {
      const sum = r.breakdown.reduce((s, b) => s + b.contribution, 0);
      expect(Math.abs(sum - r.score)).toBeLessThan(1e-9);
    }
  });

  it("applies the configured weights", async () => {
    const KEY: Record<string, keyof typeof SCORING_WEIGHTS> = {
      skill_overlap: "skillOverlap",
      sector_interest_overlap: "sectorInterestOverlap",
      education_overlap: "educationOverlap",
      industry_adjacency: "industryAdjacency",
      stage_role_fit: "stageRoleFit",
      embedding_similarity: "embeddingSimilarity",
    };
    const results = await rankFounders(profile, records, {}, undefined);
    const weights = Object.values(SCORING_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(weights).toBeCloseTo(1.0, 10);
    for (const r of results) {
      for (const b of r.breakdown) {
        expect(b.weight).toBe(SCORING_WEIGHTS[KEY[b.feature]]);
        expect(b.contribution).toBeCloseTo(b.raw * b.weight, 10);
      }
    }
  });

  it("produces a why-relevant line only from real evidence", async () => {
    const results = await rankFounders(profile, records, {}, undefined);
    const strong = results.find((r) => r.person.id === "strong")!;
    expect(strong.why_relevant).toMatch(/typescript|devtools|education/i);
    const weak = results.find((r) => r.person.id === "weak")!;
    // no fabricated overlap for the weak record
    expect(weak.why_relevant).not.toMatch(/typescript|devtools|IIT Madras/i);
  });

  it("skills matching uses record text, so the strong record scores higher on skill overlap", async () => {
    const results = await rankFounders(profile, records, {}, undefined);
    const skill = (id: string) =>
      results.find((r) => r.person.id === id)!.breakdown.find((b) => b.feature === "skill_overlap")!;
    expect(skill("strong").raw).toBeGreaterThan(0);
    expect(skill("weak").raw).toBe(0);
  });
});
