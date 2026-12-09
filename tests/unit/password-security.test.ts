import { describe, expect, it } from "vitest";
import { passwordIsStrong } from "../../lib/password-security";

describe("passwordIsStrong", () => {
  it("accepts strong passwords within the supported length", () => {
    expect(passwordIsStrong("Aa1!bcde")).toBe(true);
  });

  it("rejects passwords shorter than eight characters", () => {
    expect(passwordIsStrong("Aa1!bcd")).toBe(false);
  });

  it("rejects passwords longer than the authentication provider limit", () => {
    expect(passwordIsStrong("Aa1!" + "x".repeat(69))).toBe(false);
  });

  it("requires upper, lower, numeric, and symbol characters", () => {
    expect(passwordIsStrong("abcdefgh1!")).toBe(false);
    expect(passwordIsStrong("ABCDEFGH1!")).toBe(false);
    expect(passwordIsStrong("Abcdefgh!")).toBe(false);
    expect(passwordIsStrong("Abcdefgh1")).toBe(false);
  });
});
