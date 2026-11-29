import { describe, expect, it } from "vitest";
import { z } from "zod";

import { AppError, defaultMessage, toAppError, validationError } from "@/lib/errors";
import { redact } from "@/lib/logger";
import { scrubSecretPaths } from "@/lib/sentry-options";

describe("toAppError", () => {
  it.each([
    ["CCC_UNAUTHENTICATED", "UNAUTHENTICATED"],
    ["CCC_FORBIDDEN", "FORBIDDEN"],
    ["CCC_NOT_FOUND", "NOT_FOUND"],
    ["CCC_CONFLICT", "CONFLICT"],
    ["CCC_INVALID", "VALIDATION"],
    ["CCC_LAST_OWNER", "LAST_OWNER"],
    ["CCC_INVITATION_INVALID", "INVITATION_INVALID"],
    ["CCC_MFA_REQUIRED", "MFA_REQUIRED"],
  ] as const)("maps %s to %s", (message, code) => {
    const error = toAppError({ message, code: "P0001", hint: null });
    expect(error.code).toBe(code);
    expect(error.message).toBe(defaultMessage(code));
  });

  it("prefers the database hint as the user-facing message", () => {
    expect(toAppError({ message: "CCC_CONFLICT", hint: "That URL is taken." }).message).toBe(
      "That URL is taken.",
    );
  });

  it("maps unique and privilege violations", () => {
    expect(toAppError({ message: "duplicate key", code: "23505" }).code).toBe("CONFLICT");
    expect(toAppError({ message: "permission denied", code: "42501" }).code).toBe("FORBIDDEN");
  });

  it("hides unknown errors behind INTERNAL", () => {
    const error = toAppError(new Error("relation secret_table does not exist"));
    expect(error.code).toBe("INTERNAL");
    expect(error.message).not.toContain("secret_table");
    expect(toAppError(null).code).toBe("INTERNAL");
  });

  it("passes AppError through unchanged", () => {
    const original = new AppError("FORBIDDEN", "No.");
    expect(toAppError(original)).toBe(original);
  });
});

describe("validationError", () => {
  it("collects field errors by path", () => {
    const schema = z.object({
      name: z.string().min(1, "Required"),
      nested: z.object({ email: z.email("Bad email") }),
    });
    const result = schema.safeParse({ name: "", nested: { email: "nope" } });
    expect(result.success).toBe(false);
    if (result.success) return;
    const error = validationError(result.error);
    expect(error.code).toBe("VALIDATION");
    expect(error.fieldErrors).toEqual({ name: ["Required"], "nested.email": ["Bad email"] });
  });
});

describe("redact", () => {
  it("redacts sensitive keys at any depth", () => {
    expect(
      redact({
        userId: "u1",
        password: "hunter2",
        headers: { Authorization: "Bearer x", cookie: "sb=1", "x-request-id": "r1" },
        invite: { token: "abc", email: "a@example.test" },
        list: [{ api_key: "k" }, { refresh_token: "r" }],
        recoveryCode: "ABCDE-FGHIJ",
      }),
    ).toEqual({
      userId: "u1",
      password: "[Redacted]",
      headers: { Authorization: "[Redacted]", cookie: "[Redacted]", "x-request-id": "r1" },
      invite: { token: "[Redacted]", email: "a@example.test" },
      list: [{ api_key: "[Redacted]" }, { refresh_token: "[Redacted]" }],
      recoveryCode: "[Redacted]",
    });
  });

  it("serializes errors without their cause chain and truncates deep values", () => {
    const serialized = redact(new Error("boom")) as { name: string; message: string };
    expect(serialized.name).toBe("Error");
    expect(serialized.message).toBe("boom");

    let deep: Record<string, unknown> = { value: 1 };
    for (let i = 0; i < 10; i++) deep = { next: deep };
    expect(JSON.stringify(redact(deep))).toContain("[Truncated]");
  });
});

describe("scrubSecretPaths", () => {
  const token = "a".repeat(64);

  it("replaces invitation tokens anywhere in a Sentry event, repeatedly", () => {
    const event = {
      transaction: `/invite/${token}`,
      request: { url: `https://app.example.test/invite/${token}?x=1` },
      breadcrumbs: [{ data: { from: "/app", to: `/invite/${token}` } }],
    };
    for (let i = 0; i < 3; i++) {
      expect(JSON.stringify(scrubSecretPaths(event))).not.toContain(token);
    }
    expect(scrubSecretPaths(event).request.url).toBe("https://app.example.test/invite/[token]?x=1");
  });

  it("returns other values unchanged", () => {
    const event = { transaction: "/o/acme/settings" };
    expect(scrubSecretPaths(event)).toBe(event);
    expect(scrubSecretPaths(null)).toBeNull();
  });
});
