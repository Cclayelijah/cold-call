import * as Sentry from "@sentry/nextjs";

import { sentryDataCollection, sentryScrubbing } from "@/lib/sentry-options";

export function register() {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
    dataCollection: sentryDataCollection,
    ...sentryScrubbing,
    tracesSampleRate: 0.1,
  });
}

export const onRequestError = Sentry.captureRequestError;
