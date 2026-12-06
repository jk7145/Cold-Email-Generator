import { describe, expect, it } from "vitest";
import {
  syntaxValid,
  isRoleAddress,
  checkCandidate,
  candidateEmails,
} from "../src/lib/emailvalidate";

describe("email validator", () => {
  it("rejects bad syntax", async () => {
    expect(syntaxValid("not-an-email")).toBe(false);
    expect(syntaxValid("a@b")).toBe(false);
    expect(syntaxValid("a b@c.com")).toBe(false);
    expect(syntaxValid("abhinav@postman.com")).toBe(true);
  });

  it("flags disposable domains as invalid", async () => {
    const res = await checkCandidate("someone@mailinator.com");
    expect(res.status).toBe("invalid");
    expect(res.reason).toBe("disposable domain");
  });

  it("flags role addresses as invalid", async () => {
    expect(isRoleAddress("info@postman.com")).toBe(true);
    expect(isRoleAddress("abhinav@postman.com")).toBe(false);
    const res = await checkCandidate("support@postman.com");
    expect(res.status).toBe("invalid");
    expect(res.reason).toBe("role address");
  });

  it("flags domains with no MX record as invalid", async () => {
    const res = await checkCandidate("abhinav@nonexistent-domain-xyz123.invalid");
    expect(res.status).toBe("invalid");
    expect(res.reason).toBe("no MX record");
  });

  it("marks a pattern match on an MX-valid domain as guessed_unverified, never verified", async () => {
    const res = await checkCandidate("abhinav@postman.com", { probe: false });
    expect(res.status).toBe("guessed_unverified");
    expect(res.mx.length).toBeGreaterThan(0);
  });

  it("generates the five documented patterns", () => {
    const cands = candidateEmails("Harshil Mathur", "razorpay.com");
    expect(cands).toContain("harshil@razorpay.com");
    expect(cands).toContain("harshil.mathur@razorpay.com");
    expect(cands).toContain("harshilm@razorpay.com"); // first + last initial
    expect(cands).toContain("hmathur@razorpay.com"); // first initial + last
    expect(cands).toContain("harshil_mathur@razorpay.com");
  });
});
