import { SCORING_WEIGHTS } from "../../config/scoring";
import type { FeatureBreakdown, MatchResult, StartupRecord, UserProfile } from "./types";

// ---- tokenisation helpers (shared by every feature) ----

const STOPWORDS = new Set(
  "a an and the of in on at to for with by from is are was were be been being it its this that these those i you we they he she as into over under across about more most other some such only own same so than too very can will just also who whom which what their there has have had do does did not no nor but if while during before after above below up down out off again further once here when where why how all any both each few my our your his her them they them".split(
    " "
  )
);

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s+#.]/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^[.]+|[.]+$/g, ""))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t) && !/^\d+$/.test(t));
}

export function stems(tokens: string[]): string[] {
  // light stemming: strip common suffixes so "testing" ~ "test"
  const out = tokens.map((t) =>
    t
      .replace(/(ations|ation|ings|ing|ers|er|ies|ed|es|s)$/, (m) =>
        t.length - m.length >= 3 ? "" : m
      )
  );
  return out.map((t) => t);
}

function containsAny(haystack: string[], needles: string[]): string[] {
  const matched: string[] = [];
  for (const needle of needles) {
    const n = needle.toLowerCase();
    if (n.length < 3) continue;
    if (haystack.some((h) => h === n || (h.includes(n) || n.includes(h)) && Math.abs(h.length - n.length) <= 6)) {
      matched.push(needle);
    }
  }
  return matched;
}

// ---- the six features ----

function recordBlob(r: StartupRecord): string {
  return [
    r.company,
    r.sector,
    r.what_company_does,
    r.founder_background,
    r.founder_name,
    r.city,
  ].join(" ");
}

function skillOverlap(profile: UserProfile, r: StartupRecord) {
  const blob = stems(tokenize(recordBlob(r)));
  const matched = containsAny(blob, profile.skills);
  return { raw: profile.skills.length ? matched.length / profile.skills.length : 0, evidence: matched };
}

function sectorInterestOverlap(profile: UserProfile, r: StartupRecord) {
  const blob = stems(tokenize(recordBlob(r)));
  const matched = containsAny(blob, [...profile.interests, ...profile.looking_for.split(/[,.]/)]);
  const denom = profile.interests.length + 1;
  return { raw: Math.min(1, matched.length / denom), evidence: matched };
}

function educationOverlap(profile: UserProfile, r: StartupRecord) {
  const blob = tokenize(recordBlob(r));
  const tokens: string[] = [];
  if (profile.college) tokens.push(profile.college);
  if (profile.degree) tokens.push(profile.degree);
  const matched = containsAny(blob, tokens);
  return { raw: tokens.length ? Math.min(1, matched.length / tokens.length) : 0, evidence: matched };
}

function industryAdjacency(profile: UserProfile, r: StartupRecord) {
  const blob = stems(tokenize(recordBlob(r)));
  const matched = containsAny(blob, profile.past_roles);
  return { raw: profile.past_roles.length ? Math.min(1, matched.length / profile.past_roles.length) : 0, evidence: matched };
}

function stageRoleFit(profile: UserProfile, r: StartupRecord) {
  const evidence: string[] = [];
  const looking = (profile.looking_for || "").toLowerCase();
  let stageScore = 0.35; // neutral
  const stagePrefs: [string[], string[]][] = [
    [["early", "seed", "small", "founding"], ["Early", "Growth"]],
    [["unicorn", "large", "scale", "established"], ["Unicorn", "Public"]],
    [["bootstrapped", "profitable"], ["Bootstrapped"]],
  ];
  for (const [needles, stages] of stagePrefs) {
    if (needles.some((n) => looking.includes(n)) && stages.includes(r.stage)) {
      stageScore = 1;
      evidence.push(`stage: ${r.stage}`);
      break;
    }
    if (needles.some((n) => looking.includes(n)) && !stages.includes(r.stage)) {
      stageScore = 0.15;
    }
  }
  if (stageScore === 0.35) evidence.push(`stage: ${r.stage} (no stated preference)`);
  // role fit: a technical co-founder/CTO is the best fit for an engineering intern
  const role = r.founder_role.toLowerCase();
  const technical = /cto|chief technology|technical/.test(role);
  const roleScore = technical ? 1 : /co-founder|founder/.test(role) ? 0.8 : 0.5;
  if (technical) evidence.push("technical founder (CTO)");
  return { raw: (stageScore + roleScore) / 2, evidence };
}

function lexicalSimilarity(a: string, b: string): number {
  const ta = new Set(stems(tokenize(a)));
  const tb = new Set(stems(tokenize(b)));
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  return inter / Math.sqrt(ta.size * tb.size);
}

export interface EmbeddingFn {
  (text: string): Promise<number[] | null>;
}

function cosine(a: number[], b: number[]): number {
  let dot = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) dot += a[i] * b[i];
  const na = Math.sqrt(a.reduce((s, v) => s + v * v, 0));
  const nb = Math.sqrt(b.reduce((s, v) => s + v * v, 0));
  if (!na || !nb) return 0;
  return dot / (na * nb);
}

export async function rankFounders(
  profile: UserProfile,
  records: StartupRecord[],
  embeddings: Record<string, number[]>,
  embed?: EmbeddingFn
): Promise<MatchResult[]> {
  const profileSummary = [
    profile.name,
    profile.degree,
    profile.college,
    ...profile.past_roles,
    ...profile.skills,
    ...profile.interests,
    profile.looking_for,
    ...profile.answers.map((a) => a.answer),
  ].join(". ");

  const profileVec = embed ? await embed(profileSummary) : null;

  const results: MatchResult[] = records.map((r) => {
    const feats: { feature: string; raw: number; evidence: string[] }[] = [
      { feature: "skill_overlap", ...skillOverlap(profile, r) },
      { feature: "sector_interest_overlap", ...sectorInterestOverlap(profile, r) },
      { feature: "education_overlap", ...educationOverlap(profile, r) },
      { feature: "industry_adjacency", ...industryAdjacency(profile, r) },
      { feature: "stage_role_fit", ...stageRoleFit(profile, r) },
    ];

    // embedding similarity: model if available, lexical cosine fallback
    let embRaw = 0;
    let embEvidence = "lexical fallback";
    const recordSummary = recordBlob(r);
    if (profileVec && embeddings[r.id]) {
      embRaw = Math.max(0, cosine(profileVec, embeddings[r.id]));
      embEvidence = "all-MiniLM-L6-v2 cosine";
    } else {
      embRaw = Math.max(0, lexicalSimilarity(profileSummary, recordSummary));
    }
    feats.push({ feature: "embedding_similarity", raw: embRaw, evidence: [embEvidence] });

const FEATURE_TO_WEIGHT_KEY: Record<string, keyof typeof SCORING_WEIGHTS> = {
  skill_overlap: "skillOverlap",
  sector_interest_overlap: "sectorInterestOverlap",
  education_overlap: "educationOverlap",
  industry_adjacency: "industryAdjacency",
  stage_role_fit: "stageRoleFit",
  embedding_similarity: "embeddingSimilarity",
};

    const breakdown: FeatureBreakdown[] = feats.map((f) => {
      const weight = SCORING_WEIGHTS[FEATURE_TO_WEIGHT_KEY[f.feature]];
      return { ...f, weight, contribution: f.raw * weight };
    });

    const score = breakdown.reduce((s, b) => s + b.contribution, 0);
    return { person: r, score, breakdown, why_relevant: buildWhy(breakdown, profile, r) };
  });

  results.sort((a, b) => b.score - a.score);
  return results;
}

export function buildWhy(breakdown: FeatureBreakdown[], profile: UserProfile, r: StartupRecord): string {
  const parts: string[] = [];
  const by = Object.fromEntries(breakdown.map((b) => [b.feature, b]));
  const skills = by.skill_overlap?.evidence ?? [];
  if (skills.length) parts.push(`skills: ${skills.slice(0, 3).join(", ")}`);
  const interests = by.sector_interest_overlap?.evidence ?? [];
  if (interests.length) parts.push(`shared interests in ${interests.slice(0, 2).join(" and ")}`);
  const edu = by.education_overlap?.evidence ?? [];
  if (edu.length) parts.push(`education overlap (${edu[0]})`);
  const roles = by.industry_adjacency?.evidence ?? [];
  if (roles.length) parts.push(`past-role adjacency (${roles.slice(0, 2).join(", ")})`);
  const stage = by.stage_role_fit?.evidence ?? [];
  if (stage.length && stage[0].startsWith("stage:")) parts.push(stage[0]);
  if (by.stage_role_fit?.evidence.includes("technical founder (CTO)")) parts.push("technical founder you can learn from");
  if (!parts.length) parts.push(`${r.sector} company — ${r.what_company_does.split(";")[0].toLowerCase()}`);
  return parts.slice(0, 3).join(" · ");
}

export function profileSummaryText(profile: UserProfile): string {
  return [
    profile.name,
    profile.degree,
    profile.college,
    ...profile.past_roles,
    ...profile.skills,
    ...profile.interests,
    profile.looking_for,
    ...profile.answers.map((a) => a.answer),
  ].join(". ");
}
