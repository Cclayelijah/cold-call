/**
 * Current versions of the legal documents shown at /terms and /privacy. Bump a version when the text
 * changes materially; users are asked to accept the new version on their next visit.
 */
export const TERMS_VERSION = "2026-11-18";
export const PRIVACY_VERSION = "2026-11-18";

export interface LegalAcceptance {
  document: "terms" | "privacy";
  version: string;
}

export function hasAcceptedCurrentLegal(acceptances: readonly LegalAcceptance[]): boolean {
  const accepted = (document: LegalAcceptance["document"], version: string) =>
    acceptances.some((row) => row.document === document && row.version === version);
  return accepted("terms", TERMS_VERSION) && accepted("privacy", PRIVACY_VERSION);
}
