import { describe, expect, it } from "vitest";

import { APP_HOME, classifyRoute, isMfaExempt, orgPath, projectPath, safeNextPath } from "@/lib/routes";

describe("safeNextPath", () => {
  it.each([
    ["/o/acme", "/o/acme"],
    ["/o/acme/projects?archived=1#top", "/o/acme/projects?archived=1#top"],
    ["/account/../app", "/app"],
  ])("keeps same-origin path %s", (input, expected) => {
    expect(safeNextPath(input)).toBe(expected);
  });

  it.each([
    [null],
    [undefined],
    [""],
    ["https://evil.test"],
    ["//evil.test/path"],
    ["/\\evil.test"],
    ["javascript:alert(1)"],
    ["relative/path"],
    ["/app\nSet-Cookie: x=1"],
  ])("falls back for unsafe value %j", (input) => {
    expect(safeNextPath(input)).toBe(APP_HOME);
  });

  it("uses a custom fallback", () => {
    expect(safeNextPath("//evil.test", "/login")).toBe("/login");
  });
});

describe("classifyRoute", () => {
  it.each([
    ["/", "public"],
    ["/terms", "public"],
    ["/privacy", "public"],
    ["/verify-email", "public"],
    ["/auth/confirm", "public"],
    ["/auth/callback", "public"],
    ["/api/health", "public"],
    ["/login", "guest-only"],
    ["/signup", "guest-only"],
    ["/forgot-password", "guest-only"],
    ["/app", "protected"],
    ["/reset-password", "protected"],
    ["/mfa", "protected"],
    ["/o/acme", "protected"],
    ["/account/security", "protected"],
    ["/invite/abc", "protected"],
    ["/authx", "protected"],
    ["/terms/extra", "protected"],
  ] as const)("%s is %s", (path, expected) => {
    expect(classifyRoute(path)).toBe(expected);
  });
});

describe("isMfaExempt", () => {
  it("exempts the MFA challenge and auth callbacks", () => {
    expect(isMfaExempt("/mfa")).toBe(true);
    expect(isMfaExempt("/auth/signout")).toBe(true);
    expect(isMfaExempt("/terms")).toBe(true);
  });

  it("does not exempt application routes", () => {
    expect(isMfaExempt("/o/acme")).toBe(false);
    expect(isMfaExempt("/account/security")).toBe(false);
  });
});

describe("path helpers", () => {
  it("builds organization and project paths", () => {
    expect(orgPath("acme")).toBe("/o/acme");
    expect(orgPath("acme", "settings", "members")).toBe("/o/acme/settings/members");
    expect(orgPath("acme", "", "projects")).toBe("/o/acme/projects");
    expect(projectPath("acme", "outbound", "settings")).toBe("/o/acme/projects/outbound/settings");
  });
});
