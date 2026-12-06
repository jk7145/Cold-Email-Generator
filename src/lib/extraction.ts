import type { UserProfile } from "./types";

// Rule-based CV extraction. The local LLM path (Ollama) is optional; when it
// is unavailable this file alone produces the profile. Rules first, always.

const SKILL_KEYWORDS = [
  "javascript", "typescript", "python", "java", "c++", "c", "go", "rust", "sql",
  "react", "react native", "next.js", "node.js", "express", "django", "flask",
  "fastapi", "spring", "html", "css", "tailwind", "tailwindcss",
  "mongodb", "postgresql", "mysql", "redis", "firebase", "supabase", "sqlite",
  "docker", "kubernetes", "aws", "gcp", "azure", "ci/cd", "git", "github",
  "graphql", "rest", "api design", "microservices", "system design",
  "machine learning", "deep learning", "nlp", "computer vision", "pytorch",
  "tensorflow", "pandas", "numpy", "scikit-learn", "data analysis",
  "android", "ios", "flutter", "kotlin", "swift",
  "testing", "jest", "vitest", "cypress", "playwright",
  "figma", "ui/ux", "product management", "agile", "scrum",
];

const INTEREST_KEYWORDS = [
  "startups", "fintech", "devtools", "developer tools", "saas", "ai",
  "artificial intelligence", "machine learning", "web3", "crypto", "edtech",
  "healthtech", "e-commerce", "ecommerce", "logistics", "mobility", "ev",
  "climate", "open source", "product design", "growth", "b2b", "d2c",
  "marketplaces", "payments", "banking", "investing", "india", "bharat",
];

const DEGREE_PATTERNS = [
  /b\.?\s?tech\b[^.\n]*/i,
  /b\.?e\.?\b[^.\n]*/i,
  /bachelor[^.\n]*/i,
  /m\.?\s?tech\b[^.\n]*/i,
  /master[^.\n]{0,80}/i,
  /b\.?sc\b[^.\n]*/i,
  /b\.?com\b[^.\n]*/i,
  /m\.?sc\b[^.\n]*/i,
  /dual degree[^.\n]*/i,
];

const COLLEGE_PATTERNS = [
  /iit\s*[a-z]*/i,
  /nit\s*[a-z]*/i,
  /iiit\s*[a-z]*/i,
  /bits\s*pilani/i,
  /bits\s*[a-z]*/i,
  /[\w\s]+institute of technology/i,
  /[\w\s]+college of engineering/i,
  /[\w\s]+university/i,
  /[\w\s]+institute[^.\n]{0,40}/i,
];

function findSkills(text: string): string[] {
  const lower = text.toLowerCase();
  return SKILL_KEYWORDS.filter((s) => phrasePresent(lower, s));
}

function phrasePresent(lowerText: string, phrase: string): boolean {
  if (phrase.includes(" ") || phrase.includes(".") || phrase.includes("/") || phrase.includes("+"))
    return lowerText.includes(phrase);
  // single-word keyword: require a word boundary so "ev" never matches "developer"
  const re = new RegExp(`(^|[^a-z0-9])${phrase.replace(/[.+]/g, "\\$&")}($|[^a-z0-9])`, "i");
  return re.test(lowerText);
}

function findInterests(text: string): string[] {
  const lower = text.toLowerCase();
  return INTEREST_KEYWORDS.filter((s) => phrasePresent(lower, s));
}

function findDegree(text: string): string {
  for (const p of DEGREE_PATTERNS) {
    const m = text.match(p);
    if (m) return m[0].trim().slice(0, 80);
  }
  return "";
}

function findCollege(text: string): string {
  for (const p of COLLEGE_PATTERNS) {
    const m = text.match(p);
    if (m) return m[0].trim().slice(0, 80);
  }
  return "";
}

function findPastRoles(text: string): string[] {
  // "Intern at Foo", "Software Engineer, Bar", "worked at Baz"
  const patterns = [
    /(?:[Ii]ntern(?:ship)?|[Ee]ngineer|[Dd]eveloper|[Aa]nalyst)\s+(?:at|@|,|-)\s+([A-Z][\w&.\- ]{2,30})/g,
    /(?:[Ww]orked|[Ww]orking)\s+at\s+([A-Z][\w&.\- ]{2,30})/g,
  ];
  const out = new Set<string>();
  for (const p of patterns) {
    let m: RegExpExecArray | null;
    while ((m = p.exec(text)) !== null) {
      const cleaned = m[1].trim().replace(/\s+(and|the)\b.*$/i, "");
      if (cleaned.length > 2 && cleaned.length < 40) out.add(cleaned);
    }
  }
  return [...out].slice(0, 6);
}

function findName(text: string): string {
  const m = text.match(/^[A-Z][a-z]+ [A-Z][a-z]+/m);
  return m ? m[0] : "";
}

function findLookingFor(text: string): string {
  const m = text.match(/(?:looking for|seeking|objective|goal)[:\s]*([^.\n]{10,120})/i);
  return m ? m[1].trim() : "";
}

export function extractProfileRules(text: string): UserProfile {
  return {
    name: findName(text),
    college: findCollege(text),
    degree: findDegree(text),
    past_roles: findPastRoles(text),
    skills: findSkills(text),
    interests: findInterests(text),
    looking_for: findLookingFor(text),
    answers: [],
    confirmed: false,
    source: "cv",
  };
}

// Optional Ollama structuring: asks a local model to normalise the rule output.
// Every field must already exist from the rules pass; the LLM only refines.
export async function structureWithLLM(
  text: string,
  rules: UserProfile
): Promise<UserProfile> {
  const url = process.env.OLLAMA_URL || "http://localhost:11434";
  const model = process.env.OLLAMA_MODEL || "qwen2.5";
  const prompt = `You extract structured facts from a CV. Return ONLY JSON with keys: name, college, degree, past_roles (array), skills (array), interests (array), looking_for (string). Use only facts present in the text. Never invent. CV:\n\n${text.slice(0, 4000)}\n\nRules-pass extraction for reference (do not add facts that are not in either): ${JSON.stringify(rules)}`;
  try {
    const res = await fetch(`${url}/api/generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt, stream: false, format: "json" }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return rules;
    const data = (await res.json()) as { response?: string };
    const parsed = JSON.parse((data.response || "{}").match(/\{[\s\S]*\}/)?.[0] ?? "{}");
    return {
      ...rules,
      name: typeof parsed.name === "string" && parsed.name ? parsed.name : rules.name,
      college: typeof parsed.college === "string" && parsed.college ? parsed.college : rules.college,
      degree: typeof parsed.degree === "string" && parsed.degree ? parsed.degree : rules.degree,
      past_roles: Array.isArray(parsed.past_roles) && parsed.past_roles.length ? parsed.past_roles.map(String) : rules.past_roles,
      skills: Array.isArray(parsed.skills) && parsed.skills.length ? parsed.skills.map(String) : rules.skills,
      interests: Array.isArray(parsed.interests) && parsed.interests.length ? parsed.interests.map(String) : rules.interests,
      looking_for: typeof parsed.looking_for === "string" && parsed.looking_for ? parsed.looking_for : rules.looking_for,
      source: "mixed",
    };
  } catch {
    return rules; // LLM unavailable — rules pass stands
  }
}
