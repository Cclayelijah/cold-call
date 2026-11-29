import { z } from "zod";

const flag = z
  .enum(["true", "false", ""])
  .optional()
  .transform((value) => value === "true");

const publicSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: flag,
  NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED: flag,
  NEXT_PUBLIC_SENTRY_DSN: z
    .url()
    .optional()
    .or(z.literal("").transform(() => undefined)),
});

export type PublicEnv = z.infer<typeof publicSchema>;

let cachedPublicEnv: PublicEnv | undefined;

/**
 * Public (browser-safe) configuration. Each variable must be referenced literally so Next.js can
 * inline it into client bundles.
 */
export function getPublicEnv(): PublicEnv {
  if (cachedPublicEnv) return cachedPublicEnv;
  const parsed = publicSchema.safeParse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL || undefined,
    NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED,
    NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED: process.env.NEXT_PUBLIC_AUTH_MICROSOFT_ENABLED,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  });
  if (!parsed.success) {
    throw new Error(
      `Invalid public environment configuration: ${z.prettifyError(parsed.error)}. See .env.example.`,
    );
  }
  cachedPublicEnv = parsed.data;
  return cachedPublicEnv;
}
