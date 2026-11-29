export const APP_HOME = "/app";

const PUBLIC_EXACT = new Set(["/", "/terms", "/privacy", "/verify-email"]);
const GUEST_ONLY = new Set(["/login", "/signup", "/forgot-password"]);
const PUBLIC_PREFIXES = ["/auth/", "/api/health"];
const MFA_EXEMPT_PREFIXES = ["/mfa", "/auth/", "/api/health", "/terms", "/privacy"];

export type RouteAccess = "public" | "guest-only" | "protected";

export function classifyRoute(pathname: string): RouteAccess {
  if (GUEST_ONLY.has(pathname)) return "guest-only";
  if (PUBLIC_EXACT.has(pathname)) return "public";
  if (
    PUBLIC_PREFIXES.some((prefix) => pathname === prefix.replace(/\/$/, "") || pathname.startsWith(prefix))
  ) {
    return "public";
  }
  return "protected";
}

export function isMfaExempt(pathname: string): boolean {
  return MFA_EXEMPT_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix));
}

/**
 * Returns a same-origin relative path or the fallback. Rejects absolute URLs, protocol-relative
 * URLs (`//evil.test`) and backslash tricks (`/\evil.test`) to prevent open redirects.
 */
export function safeNextPath(next: string | null | undefined, fallback: string = APP_HOME): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f]/.test(next)) return fallback;
  try {
    const parsed = new URL(next, "http://localhost");
    if (parsed.origin !== "http://localhost") return fallback;
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function orgPath(orgSlug: string, ...segments: string[]): string {
  const rest = segments.filter(Boolean).join("/");
  return rest ? `/o/${orgSlug}/${rest}` : `/o/${orgSlug}`;
}

export function projectPath(orgSlug: string, projectSlug: string, ...segments: string[]): string {
  return orgPath(orgSlug, "projects", projectSlug, ...segments);
}
