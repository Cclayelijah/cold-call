/**
 * Deterministic date formatting (fixed locale and explicit time zone) so server-rendered and
 * hydrated output match. Pass the viewer's profile time zone.
 */
export function formatDate(value: string | Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone }).format(new Date(value));
}

export function formatDateTime(value: string | Date, timeZone = "UTC"): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone }).format(
    new Date(value),
  );
}
