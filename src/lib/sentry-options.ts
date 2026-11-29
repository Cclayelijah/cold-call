import type * as Sentry from "@sentry/nextjs";

type InitOptions = NonNullable<Parameters<typeof Sentry.init>[0]>;

// CRM data is personal data: send stack traces and request ids, never cookies, bodies, auth query
// parameters (token_hash, code) or user identities.
export const sentryDataCollection: InitOptions["dataCollection"] = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ["user-agent", "x-request-id"] }, response: false },
  httpBodies: [],
  urlQueryParams: false,
};

// Invitation tokens are bearer secrets carried in the URL path, which urlQueryParams does not cover.
const INVITE_TOKEN_PATH = /\/invite\/[0-9a-f]{64}/gi;

export function scrubSecretPaths<T>(value: T): T {
  if (value === null || value === undefined) return value;
  const serialized = JSON.stringify(value);
  const scrubbed = serialized.replace(INVITE_TOKEN_PATH, "/invite/[token]");
  return scrubbed === serialized ? value : (JSON.parse(scrubbed) as T);
}

export const sentryScrubbing: Pick<InitOptions, "beforeSend" | "beforeSendTransaction" | "beforeBreadcrumb"> =
  {
    beforeSend: (event) => scrubSecretPaths(event),
    beforeSendTransaction: (event) => scrubSecretPaths(event),
    beforeBreadcrumb: (breadcrumb) => scrubSecretPaths(breadcrumb),
  };
