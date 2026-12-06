export interface StartupRecord {
  id: string;
  company: string;
  website: string;
  domain: string;
  sector: string;
  stage: string;
  city: string;
  founded_year: number;
  founder_name: string;
  founder_role: string;
  founder_public_profile_url: string;
  founder_background: string;
  what_company_does: string;
  source_url: string;
  retrieved_on: string;
  email: string;
  email_status: "verified_mx" | "likely_catch_all" | "guessed_unverified" | "invalid" | "unknown";
}

export interface UserProfile {
  name: string;
  college: string;
  degree: string;
  past_roles: string[];
  skills: string[];
  interests: string[];
  looking_for: string;
  answers: { question: string; answer: string }[];
  confirmed: boolean;
  source: "cv" | "form" | "mixed";
}

export interface FeatureBreakdown {
  feature: string;
  raw: number; // 0..1
  weight: number;
  contribution: number; // raw * weight
  evidence: string[]; // the actual matched tokens/facts
}

export interface MatchResult {
  person: StartupRecord;
  score: number;
  breakdown: FeatureBreakdown[];
  why_relevant: string;
}

export interface EmailClaim {
  claim: string;
  source: string; // "record.founder_name", "profile.college", etc.
}

export interface EmailDraft {
  person_id: string;
  subject: string;
  body: string;
  claims: EmailClaim[];
  generated_by: "template" | "llm";
  word_count: number;
  verified?: boolean;
}
