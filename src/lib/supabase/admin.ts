import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getPublicEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env.server";
import { AppError } from "@/lib/errors";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Secret-key client. Bypasses RLS. Restricted to Supabase Auth admin operations (MFA factor reset,
 * account deletion), recovery code hashes, and the personal audit/notification rows those flows
 * write. Never use it for tenant data.
 */
export function createAdminClient() {
  const secretKey = getServerEnv().SUPABASE_SECRET_KEY;
  if (!secretKey) {
    throw new AppError(
      "INTERNAL",
      "This operation requires SUPABASE_SECRET_KEY to be configured on the server.",
    );
  }
  return createClient<Database>(getPublicEnv().NEXT_PUBLIC_SUPABASE_URL, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
