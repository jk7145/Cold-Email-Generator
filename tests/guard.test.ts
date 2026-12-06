import { describe, expect, it, beforeEach } from "vitest";
import { assertRecipient } from "../src/lib/mailer";

describe("test-recipient guard", () => {
  beforeEach(() => {
    process.env.TEST_RECIPIENT = "me@example.com";
  });

  it("allows exactly the configured TEST_RECIPIENT", () => {
    expect(assertRecipient("me@example.com")).toBe("me@example.com");
    expect(assertRecipient("  ME@Example.COM ")).toBe("me@example.com");
  });

  it("refuses any other recipient", () => {
    expect(() => assertRecipient("founder@razorpay.com")).toThrow(/Refused/);
    expect(() => assertRecipient("me@example.com.au")).toThrow(/Refused/);
    expect(() => assertRecipient("")).toThrow(/Refused|not set/);
  });

  it("refuses everything when TEST_RECIPIENT is unset", () => {
    delete process.env.TEST_RECIPIENT;
    expect(() => assertRecipient("anyone@example.com")).toThrow(/TEST_RECIPIENT is not set/);
  });

  it("is case-insensitive on the comparison (no bypass via casing)", () => {
    expect(() => assertRecipient("ME@EXAMPLE.COM")).not.toThrow();
    expect(() => assertRecipient("Me@Example.comm")).toThrow(/Refused/);
  });
});
