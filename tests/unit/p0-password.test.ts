import { describe, expect, it } from "vitest";
import { validatePassword } from "@/lib/password";
import { registerSchema } from "@/lib/validation/auth";

describe("password rules (SPEC §6.12)", () => {
  it("accepts 8+ chars with a number", () => {
    expect(validatePassword("abcdefg1").ok).toBe(true);
    expect(validatePassword("Demo@1234").ok).toBe(true);
  });
  it("rejects fewer than 8 characters", () => {
    const r = validatePassword("abc1234");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/8 characters/);
  });
  it("rejects passwords with no number", () => {
    const r = validatePassword("abcdefghij");
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/number/);
  });
});

describe("registration schema", () => {
  const base = { name: "Test User", email: "  Test@Example.com ", password: "abcdefg1" };
  it("normalises email and defaults consent to false", () => {
    const r = registerSchema.parse(base);
    expect(r.email).toBe("test@example.com");
    expect(r.marketingConsent).toBe(false);
  });
  it("accepts valid Indian mobiles and blank phone", () => {
    expect(registerSchema.safeParse({ ...base, phone: "9876543210" }).success).toBe(true);
    expect(registerSchema.safeParse({ ...base, phone: "" }).success).toBe(true);
  });
  it.each(["1234567890", "98765", "98765432101", "abcdefghij"])("rejects phone %s", (phone) => {
    expect(registerSchema.safeParse({ ...base, phone }).success).toBe(false);
  });
  it("rejects a bad email and a weak password", () => {
    expect(registerSchema.safeParse({ ...base, email: "nope" }).success).toBe(false);
    expect(registerSchema.safeParse({ ...base, password: "short1" }).success).toBe(false);
  });
});
