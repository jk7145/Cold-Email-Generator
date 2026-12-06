import type { EmailClaim, EmailDraft, MatchResult, UserProfile } from "./types";

// Email generation. Template first; optional local LLM (Ollama) rewording
// with ONLY structured facts + a banned-claims list; every generated draft is
// fact-checked against the record before use, else the template is returned.

const BANNED_CLAIMS = [
  "No flattery without a fact (never say 'inspiring', 'brilliant' etc. without a concrete reason).",
  "No invented shared history (no 'when I met you', no 'as you mentioned to me').",
  "No funding, revenue or headcount numbers unless present in the facts.",
  "No claims about the founder's past that are not in the facts.",
];

function firstWord(name: string): string {
  return name.split(/\s+/)[0] || name;
}

// First short clause of the founder background, lower-cased for flow.
function bgSentence(r: { founder_background: string }): string {
  const first = r.founder_background.split(/[.;]/)[0].trim();
  if (!first || /not deep-verified/.test(first)) {
    return "you and your co-founders built it from India for the world";
  }
  return first.charAt(0).toLowerCase() + first.slice(1);
}

function pickHook(profile: UserProfile, m: MatchResult): { text: string; source: string } {
  const by = Object.fromEntries(m.breakdown.map((b) => [b.feature, b]));
  const skills = by.skill_overlap?.evidence ?? [];
  const interests = by.sector_interest_overlap?.evidence ?? [];
  const edu = by.education_overlap?.evidence ?? [];
  const roles = by.industry_adjacency?.evidence ?? [];
  if (skills.length) {
    return { text: `I noticed we overlap on ${skills.slice(0, 2).join(" and ")}`, source: "match: skill_overlap" };
  }
  if (interests.length) {
    return { text: `I've been building in and following ${interests[0]}`, source: "match: sector_interest_overlap" };
  }
  if (edu.length) {
    return { text: `I'm also from ${edu[0]}`, source: "match: education_overlap" };
  }
  if (roles.length) {
    return { text: `I've worked adjacent to your space at ${roles[0]}`, source: "match: industry_adjacency" };
  }
  return { text: `I've been following ${m.person.company}'s work in ${m.person.sector}`, source: "record: what_company_does" };
}

export function templateDraft(profile: UserProfile, m: MatchResult): EmailDraft {
  const r = m.person;
  const hook = pickHook(profile, m);
  const intro = profile.name ? `I'm ${profile.name}` : "I'm a student engineer";
  const eduBit = profile.college ? ` at ${profile.college}` : "";
  const degreeBit = profile.degree ? `, ${profile.degree}` : "";
  const companyFact = r.what_company_does.replace(/\.$/, "").toLowerCase();
  const ask = `Would you be open to a 15-minute call this week or next?`;

  const body = [
    `Hi ${firstWord(r.founder_name)},`,
    ``,
    `${intro}${eduBit}${degreeBit}. ${hook.text}, and ${r.company} caught my attention: ${companyFact}.`,
    ``,
    `I read that you are the ${r.founder_role} of ${r.company} — ${bgSentence(r)} — and that combination is exactly the kind of team I want to learn in.`,
    `I'm a ${profile.skills.slice(0, 2).join(" and ") || "full-stack"} developer looking for a founding-engineer internship, and ${r.company} is the kind of ${r.sector} company where I could own real features end to end.`,
    ``,
    `${ask} I'd love to hear what you're building and where an intern could genuinely help.`,
    ``,
    `Thanks for your time,`,
    profile.name || "A student engineer",
  ].join("\n");

  const claims: EmailClaim[] = [
    { claim: `${r.founder_name} is the ${r.founder_role} of ${r.company}`, source: "record.founder_name / record.founder_role" },
    { claim: `Founder background: ${bgSentence(r)}`, source: "record.founder_background" },
    { claim: `${r.company} ${companyFact}`, source: "record.what_company_does" },
    { claim: `${r.company} is a ${r.sector} company in ${r.city}`, source: "record.sector / record.city" },
    { claim: hook.text, source: hook.source },
    { claim: `${intro}${eduBit}${degreeBit}`, source: "profile.name / profile.college / profile.degree" },
    { claim: `User skills: ${profile.skills.join(", ") || "full-stack"}`, source: "profile.skills" },
    { claim: `Ask: 15-minute call`, source: "fixed template ask" },
  ];

  return {
    person_id: r.id,
    subject: `15 minutes to talk ${r.sector.toLowerCase()} at ${r.company}?`,
    body,
    claims,
    generated_by: "template",
    word_count: body.split(/\s+/).filter(Boolean).length,
  };
}

export async function llmDraft(
  profile: UserProfile,
  m: MatchResult
): Promise<EmailDraft | null> {
  const url = process.env.OLLAMA_URL || "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5";
  const r = m.person;
  const facts = {
    founder: r.founder_name,
    founder_role: r.founder_role,
    company: r.company,
    city: r.city,
    sector: r.sector,
    stage: r.stage,
    what_company_does: r.what_company_does,
    founder_background: r.founder_background,
    user_name: profile.name,
    user_college: profile.college,
    user_degree: profile.degree,
    user_skills: profile.skills,
    user_interests: profile.interests,
    user_looking_for: profile.looking_for,
    shared_overlap: m.breakdown.filter((b) => b.raw > 0).map((b) => ({ feature: b.feature, evidence: b.evidence })),
  };
  const prompt = `Write a cold outreach email of 100-130 words from a student to a startup founder. Use ONLY these facts, never invent anything: ${JSON.stringify(facts)}
Banned: ${BANNED_CLAIMS.join(" ")}
Requirements: one hook grounded in a real shared overlap, one specific fact about the company, one ask for a 15-minute call, a subject line, and a clean sign-off. Format: SUBJECT: <line> then BODY: <the email>`;
  try {
    const res = await fetch(`${url}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { response?: string };
    const out = data.response || "";
    const subj = out.match(/SUBJECT:\s*(.+)/i)?.[1]?.trim();
    const bodyText = out.split(/BODY:/i)[1]?.trim();
    if (!subj || !bodyText) return null;
    const draft: EmailDraft = {
      person_id: r.id,
      subject: subj,
      body: bodyText,
      claims: [], // filled by checker below
      generated_by: "llm",
      word_count: bodyText.split(/\s+/).filter(Boolean).length,
    };
    if (!verifyDraft(draft, m, profile)) return null;
    draft.claims = buildClaimMap(draft, m, profile);
    return draft;
  } catch {
    return null;
  }
}

// ---- fact checking: every proper noun / number in the draft must exist in
// the facts corpus (record fields + profile fields). Anything else => reject.
export function factsCorpus(m: MatchResult, profile: UserProfile): string {
  const r = m.person;
  return [
    r.founder_name, firstWord(r.founder_name), r.company, r.sector, r.city,
    r.stage, r.what_company_does, r.founder_background, r.founder_role,
    profile.name, profile.college, profile.degree, profile.looking_for,
    ...profile.skills, ...profile.interests, ...profile.past_roles,
    "15-minute", "15 minutes", "call", "intern", "internship", "student",
  ].join(" | ");
}

export function verifyDraft(draft: EmailDraft, m: MatchResult, profile: UserProfile): boolean {
  const corpus = factsCorpus(m, profile).toLowerCase();
  const text = `${draft.subject} ${draft.body}`;
  // extract candidate factual tokens: capitalised words and numbers
  const tokens = text.match(/\b[A-Z][a-zA-Z.]{2,}\b|\b\d+[\w-]*\b/g) ?? [];
  for (const t of tokens) {
    if (["Hi", "Thanks", "I", "Would", "I'm", "The", "And", "But", "A", "To"].includes(t)) continue;
    if (!corpus.includes(t.toLowerCase())) return false;
  }
  // banned flattery without facts
  if (/\b(inspiring|brilliant|genius|amazing work|incredible)\b/i.test(text)) return false;
  return true;
}

function buildClaimMap(draft: EmailDraft, m: MatchResult, profile: UserProfile): EmailClaim[] {
  const r = m.person;
  const map: EmailClaim[] = [];
  const sentences = draft.body.split(/\n+|(?<=\.)\s+/);
  for (const s of sentences) {
    const line = s.trim();
    if (!line) continue;
    if (line.includes(r.company) || line.toLowerCase().includes(r.company.toLowerCase()))
      map.push({ claim: line, source: "record.company / record.what_company_does" });
    else if (line.includes(firstWord(r.founder_name)))
      map.push({ claim: line, source: "record.founder_name" });
    else if (profile.skills.some((sk) => line.toLowerCase().includes(sk.toLowerCase())))
      map.push({ claim: line, source: "profile.skills" });
    else if (line.includes(profile.college))
      map.push({ claim: line, source: "profile.college" });
    else if (/15-minute|15 minutes/i.test(line))
      map.push({ claim: line, source: "fixed ask (template requirement)" });
    else
      map.push({ claim: line, source: "template/greeting text — no factual claim" });
  }
  return map;
}

// Exported wrapper used by the edit endpoint: rebuild the claim map after edits.
export function buildClaimMapSafe(
  draft: EmailDraft,
  m: MatchResult,
  profile: UserProfile
): EmailClaim[] {
  return buildClaimMap(draft, m, profile);
}

export async function generateDraft(
  profile: UserProfile,
  m: MatchResult
): Promise<EmailDraft> {
  const llm = await llmDraft(profile, m);
  if (llm) return llm;
  const tpl = templateDraft(profile, m);
  return tpl;
}
