import "server-only";

import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { getProfile, type ProfileRow } from "@/modules/identity/persistence/profile";

/** The signed-in user's profile, loaded once per request. */
export const getViewerProfile = cache(async (userId: string): Promise<ProfileRow | null> =>
  getProfile(await createClient(), userId),
);

export async function getViewerTimeZone(userId: string): Promise<string> {
  return (await getViewerProfile(userId))?.time_zone ?? "UTC";
}
