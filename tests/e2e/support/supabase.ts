import { randomBytes } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/lib/supabase/database.types";

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

function localSupabase(): { url: string; publishableKey: string; secretKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !publishableKey || !secretKey)
    throw new Error("Local Supabase environment is not configured. Run `npx supabase start`.");
  // End-to-end tests create and delete users; they must never touch a hosted project.
  if (!LOCAL_HOSTS.has(new URL(url).hostname))
    throw new Error(`Refusing to run end-to-end tests against ${url}.`);
  return { url, publishableKey, secretKey };
}

export function adminClient(): SupabaseClient<Database> {
  const { url, secretKey } = localSupabase();
  return createClient<Database>(url, secretKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function uniqueEmail(prefix: string): string {
  return `${prefix}-${Date.now()}-${randomBytes(3).toString("hex")}@e2e.test`;
}

export function uniqueSlug(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${randomBytes(2).toString("hex")}`;
}

export interface TestUser {
  id: string;
  email: string;
  password: string;
  name: string;
  /** A client authenticated as this user, for seeding through the same RPCs the app uses. */
  client: SupabaseClient<Database>;
}

/** Creates a confirmed user who has accepted the current legal documents and finished onboarding. */
export async function createUser(name: string, options: { onboarded?: boolean } = {}): Promise<TestUser> {
  const { url, publishableKey } = localSupabase();
  const email = uniqueEmail(name.toLowerCase().replace(/\W+/g, "-"));
  const password = `E2e-${randomBytes(6).toString("hex")}-9`;
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      display_name: name,
      time_zone: "UTC",
      terms_version: "2026-11-18",
      privacy_version: "2026-11-18",
    },
  });
  if (error || !data.user) throw error ?? new Error("User was not created.");
  const client = createClient<Database>(url, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  if (options.onboarded !== false) await client.rpc("complete_onboarding").throwOnError();
  return { id: data.user.id, email, password, name, client };
}

export async function createOrganization(
  owner: TestUser,
  name: string,
): Promise<{ id: string; slug: string }> {
  const slug = uniqueSlug("e2e");
  const { data } = await owner.client
    .rpc("create_organization", { p_name: name, p_slug: slug })
    .throwOnError();
  return { id: data as string, slug };
}
