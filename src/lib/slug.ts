import { z } from "zod";

/** Mirrors private.is_reserved_slug in the database. */
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  "app",
  "api",
  "new",
  "admin",
  "settings",
  "auth",
  "login",
  "signup",
  "www",
  "help",
  "support",
  "billing",
  "system",
  "root",
  "ccc",
  "onboarding",
  "account",
  "invite",
  "invitations",
]);

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/;

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(SLUG_PATTERN, "Use 3-48 lowercase letters, numbers and hyphens (not at the start or end).");

export const organizationSlugSchema = slugSchema.refine(
  (slug) => !RESERVED_SLUGS.has(slug),
  "That URL is reserved. Choose another.",
);

/** Derives a URL slug from a display name, e.g. "Acme Sales, Inc." becomes "acme-sales-inc". */
export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
}
