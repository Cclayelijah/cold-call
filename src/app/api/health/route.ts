import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

import { getPublicEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import type { Database } from "@/lib/supabase/database.types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = request.headers.get("x-request-id") ?? undefined;
  const started = Date.now();
  let database: "ok" | "error" = "error";
  try {
    const env = getPublicEnv();
    const supabase = createClient<Database>(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
    const { data, error } = await supabase.rpc("health_check");
    if (error) throw error;
    database = data === true ? "ok" : "error";
  } catch (error) {
    logger.error("health check failed", { requestId, error });
  }
  const status = database === "ok" ? "ok" : "degraded";
  return NextResponse.json(
    { status, checks: { app: "ok", database }, latencyMs: Date.now() - started, requestId },
    { status: status === "ok" ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
