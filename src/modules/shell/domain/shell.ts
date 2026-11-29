import type { NavIcon, NavSection } from "./navigation";

/** Remembers the last visited organization so /app can return to it. Not used for authorization. */
export const LAST_ORG_COOKIE = "ccc_last_org";

/** Serializable data passed from the org layout (server) to shell components (client). */
export interface ShellOrganization {
  id: string;
  name: string;
  slug: string;
  status: "active" | "archived";
}

export interface ShellProject {
  id: string;
  name: string;
  slug: string;
}

export interface ShellUser {
  id: string;
  email: string;
  displayName: string | null;
  avatarUrl: string | null;
}

export interface ShellNavLink {
  id: string;
  label: string;
  icon: NavIcon;
  section: NavSection;
  path: string;
  href: string;
}

export function initials(name: string | null | undefined, fallback = "?"): string {
  const source = (name ?? "").trim();
  if (!source) return fallback;
  const parts = source.split(/[\s@._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}` : source.slice(0, 2);
  return letters.toUpperCase();
}
