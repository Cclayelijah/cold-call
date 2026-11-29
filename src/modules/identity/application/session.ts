import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { AppError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export interface SessionUser {
  id: string;
  email: string;
  aal: "aal1" | "aal2";
  sessionId: string | undefined;
}

/**
 * The signed-in user from verified JWT claims (signature-checked by supabase-js). Only `sub`, `email`,
 * `aal` and `session_id` are read; user-editable metadata is never used for authorization.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    aal: claims.aal === "aal2" ? "aal2" : "aal1",
    sessionId: typeof claims.session_id === "string" ? claims.session_id : undefined,
  };
});

/** For pages and layouts: redirects to sign-in when there is no session. */
export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  return user;
}

/** For server actions: throws instead of redirecting so the caller receives an ActionResult. */
export async function requireActionUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Your session has expired. Please sign in again.");
  return user;
}
