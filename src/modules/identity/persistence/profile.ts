import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";
import type { LegalAcceptance } from "@/modules/identity/domain/legal";
import type { NotificationPreferences } from "@/modules/identity/domain/schemas";

export interface ProfileRow {
  id: string;
  email: string | null;
  display_name: string | null;
  avatar_path: string | null;
  time_zone: string;
  locale: string;
  notification_preferences: NotificationPreferences;
  onboarding_completed_at: string | null;
}

export async function getProfile(supabase: ServerSupabaseClient, userId: string): Promise<ProfileRow | null> {
  const data = unwrap(
    await supabase
      .from("profiles")
      .select(
        "id, email, display_name, avatar_path, time_zone, locale, notification_preferences, onboarding_completed_at",
      )
      .eq("id", userId)
      .maybeSingle(),
  );
  return data as ProfileRow | null;
}

export async function listLegalAcceptances(
  supabase: ServerSupabaseClient,
  userId: string,
): Promise<LegalAcceptance[]> {
  const data = unwrap(
    await supabase.from("legal_acceptances").select("document, version").eq("user_id", userId),
  );
  return data as LegalAcceptance[];
}

const AVATAR_URL_TTL_SECONDS = 60 * 60;

/** Avatars live in a private bucket; storage RLS limits reads to the owner and people sharing an org. */
export async function getAvatarUrl(
  supabase: ServerSupabaseClient,
  path: string | null,
): Promise<string | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("avatars").createSignedUrl(path, AVATAR_URL_TTL_SECONDS);
  return data?.signedUrl ?? null;
}

/** Signed avatar URLs keyed by storage path, in one request. */
export async function getAvatarUrls(
  supabase: ServerSupabaseClient,
  paths: Array<string | null>,
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((path): path is string => Boolean(path)))];
  if (unique.length === 0) return new Map();
  const { data } = await supabase.storage.from("avatars").createSignedUrls(unique, AVATAR_URL_TTL_SECONDS);
  const urls = new Map<string, string>();
  for (const entry of data ?? [])
    if (entry.path && entry.signedUrl && !entry.error) urls.set(entry.path, entry.signedUrl);
  return urls;
}

export async function updateProfile(
  supabase: ServerSupabaseClient,
  userId: string,
  changes: Partial<
    Pick<ProfileRow, "display_name" | "avatar_path" | "time_zone" | "locale" | "notification_preferences">
  >,
): Promise<void> {
  unwrap(await supabase.from("profiles").update(changes).eq("id", userId));
}
