import { describe, expect, it } from "vitest";

import { hasAcceptedCurrentLegal, PRIVACY_VERSION, TERMS_VERSION } from "@/modules/identity/domain/legal";
import {
  generateRecoveryCodes,
  hashRecoveryCode,
  normalizeRecoveryCode,
  RECOVERY_CODE_COUNT,
} from "@/modules/identity/domain/recovery-codes";
import { passwordSchema, recoveryCodeSchema, totpCodeSchema } from "@/modules/identity/domain/schemas";
import { describeUserAgent } from "@/modules/identity/domain/user-agent";

describe("recovery codes", () => {
  it("generates unique, well-formed codes from an unambiguous alphabet", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(RECOVERY_CODE_COUNT);
    expect(new Set(codes).size).toBe(RECOVERY_CODE_COUNT);
    for (const code of codes) expect(code).toMatch(/^[A-HJKMNP-Z2-9]{5}-[A-HJKMNP-Z2-9]{5}$/);
  });

  it("normalizes case, spaces and hyphens before hashing", async () => {
    expect(normalizeRecoveryCode(" abcde-fghjk ")).toBe("ABCDEFGHJK");
    expect(await hashRecoveryCode("abcde fghjk")).toBe(await hashRecoveryCode("ABCDE-FGHJK"));
  });

  it("hashes to SHA-256 hex", async () => {
    const hash = await hashRecoveryCode("ABCDE-FGHJK");
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toBe(await hashRecoveryCode("ABCDE-FGHJM"));
  });

  it("validates user input formats", () => {
    expect(recoveryCodeSchema.safeParse("abcde-fghjk").success).toBe(true);
    expect(totpCodeSchema.safeParse("123456").success).toBe(true);
    expect(totpCodeSchema.safeParse("12345").success).toBe(false);
    expect(totpCodeSchema.safeParse("12345a").success).toBe(false);
  });
});

describe("passwordSchema", () => {
  it("rejects short passwords", () => {
    expect(passwordSchema.safeParse("short").success).toBe(false);
  });

  it("requires letters and digits, matching the Supabase Auth policy", () => {
    expect(passwordSchema.safeParse("correct horse battery staple").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890123").success).toBe(false);
    expect(passwordSchema.safeParse("correct horse battery 9").success).toBe(true);
  });

  it("rejects passwords longer than bcrypt's 72-byte limit", () => {
    expect(passwordSchema.safeParse(`a1${"x".repeat(71)}`).success).toBe(false);
  });
});

describe("hasAcceptedCurrentLegal", () => {
  it("requires both current documents", () => {
    expect(
      hasAcceptedCurrentLegal([
        { document: "terms", version: TERMS_VERSION },
        { document: "privacy", version: PRIVACY_VERSION },
      ]),
    ).toBe(true);
    expect(hasAcceptedCurrentLegal([{ document: "terms", version: TERMS_VERSION }])).toBe(false);
    expect(
      hasAcceptedCurrentLegal([
        { document: "terms", version: "2000-01-01" },
        { document: "privacy", version: PRIVACY_VERSION },
      ]),
    ).toBe(false);
  });
});

describe("describeUserAgent", () => {
  it.each([
    [null, "Unknown device"],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36",
      "Chrome on Windows",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0",
      "Edge on Windows",
    ],
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15",
      "Safari on macOS",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      "Safari on iOS",
    ],
    ["Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0", "Firefox on Linux"],
    [
      "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Mobile Safari/537.36",
      "Chrome on Android",
    ],
    ["node", "API client"],
  ])("%j is %j", (userAgent, expected) => {
    expect(describeUserAgent(userAgent)).toBe(expected);
  });
});
