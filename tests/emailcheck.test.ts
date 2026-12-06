import { describe, expect, it } from "vitest";
import { verifyDraft } from "../src/lib/emailgen";
import type { MatchResult, StartupRecord, UserProfile } from "../src/lib/types";

const record: StartupRecord = {
  id: "postman",
  company: "Postman",
  website: "https://www.postman.com",
  domain: "postman.com",
  sector: "DevTools",
  stage: "Unicorn",
  city: "Bengaluru",
  founded_year: 2014,
  founder_name: "Abhinav Asthana",
  founder_role: "Co-founder & CEO",
  founder_public_profile_url: "https://www.postman.com",
  founder_background: "BITS Pilani alumnus.",
  what_company_does: "API platform for designing and testing APIs.",
  source_url: "https://www.postman.com",
  retrieved_on: "2026-12-06",
  email: "",
  email_status: "unknown",
};

const profile: UserProfile = {
  name: "Asha Rao",
  college: "IIT Madras",
  degree: "B.Tech",
  past_roles: [],
  skills: ["typescript"],
  interests: ["devtools"],
  looking_for: "early-stage startup internship",
  answers: [],
  confirmed: true,
  source: "form",
};

const match: MatchResult = {
  person: record,
  score: 0.6,
  breakdown: [],
  why_relevant: "",
};

function draft(body: string, subject = "15 minutes to talk devtools at Postman?") {
  return { person_id: "postman", subject, body, claims: [], generated_by: "template" as const, word_count: 50 };
}

describe("email fact-checker", () => {
  it("accepts a draft whose facts all come from the record", () => {
    const d = draft(
      `Hi Abhinav,\n\nI'm Asha from IIT Madras. Postman builds an API platform for designing and testing APIs, and I noticed we overlap on typescript.\n\nWould you be open to a 15-minute call this week?\n\nThanks,\nAsha Rao`
    );
    expect(verifyDraft(d, match, profile)).toBe(true);
  });

  it("rejects a draft containing a fact not in the record (fabricated funding)", () => {
    const d = draft(
      `Hi Abhinav,\n\nCongratulations on raising $300 million last quarter. Postman builds an API platform, and I noticed we overlap on typescript.\n\nWould you be open to a 15-minute call?\n\nThanks,\nAsha Rao`
    );
    expect(verifyDraft(d, match, profile)).toBe(false);
  });

  it("rejects invented shared history (a company that is not in the record)", () => {
    const d = draft(
      `Hi Abhinav,\n\nI loved your talk at CloudConf 2024. Postman builds an API platform, and I noticed we overlap on typescript.\n\nWould you be open to a 15-minute call?\n\nThanks,\nAsha Rao`
    );
    expect(verifyDraft(d, match, profile)).toBe(false);
  });

  it("rejects ungrounded flattery", () => {
    const d = draft(`Hi Abhinav,\n\nYour work is brilliant and inspiring. Postman builds an API platform.\n\nWould you be open to a 15-minute call?\n\nThanks,\nAsha Rao`);
    expect(verifyDraft(d, match, profile)).toBe(false);
  });
});
