/** Coarse, dependency-free description of a user agent for the sessions list, e.g. "Chrome on Windows". */
export function describeUserAgent(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown device";
  const browser = /Edg\//.test(userAgent)
    ? "Edge"
    : /OPR\//.test(userAgent)
      ? "Opera"
      : /Firefox\//.test(userAgent)
        ? "Firefox"
        : /Chrome\//.test(userAgent)
          ? "Chrome"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : /node|undici|curl|python|Go-http/i.test(userAgent)
              ? "API client"
              : "Browser";
  const os = /Windows/.test(userAgent)
    ? "Windows"
    : /iPhone|iPad|iOS/.test(userAgent)
      ? "iOS"
      : /Mac OS X|Macintosh/.test(userAgent)
        ? "macOS"
        : /Android/.test(userAgent)
          ? "Android"
          : /Linux/.test(userAgent)
            ? "Linux"
            : null;
  return os ? `${browser} on ${os}` : browser;
}

const SECURITY_EVENT_LABELS: Record<string, string> = {
  "auth.signed_in": "Signed in",
  "auth.signed_out": "Signed out",
  "auth.mfa_enrolled": "Authenticator added",
  "auth.mfa_unenrolled": "Authenticator removed",
  "auth.mfa_verified": "Two-step verification completed",
  "auth.password_changed": "Password changed",
  "auth.email_change_requested": "Email change requested",
  "auth.other_sessions_revoked": "Signed out other sessions",
  "auth.session_revoked": "Session revoked",
  "auth.recovery_codes_generated": "Recovery codes generated",
  "auth.recovery_code_used": "Recovery code used",
  "auth.recovery_code_failed": "Recovery code rejected",
  "account.profile_updated": "Profile updated",
  "account.preferences_updated": "Preferences updated",
  "account.data_exported": "Data exported",
  "account.legal_accepted": "Terms accepted",
};

export function describeSecurityEvent(action: string): string {
  return SECURITY_EVENT_LABELS[action] ?? action;
}
