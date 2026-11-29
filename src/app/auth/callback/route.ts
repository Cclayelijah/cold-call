import { NextResponse, type NextRequest } from "next/server";

import { getRequestLogger } from "@/lib/request-context";
import { APP_HOME, safeNextPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

/** OAuth (PKCE) callback: exchanges the authorization code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), APP_HOME);

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      await supabase.rpc("record_user_event", {
        p_action: "auth.signed_in",
        p_metadata: { method: "oauth" },
      });
      return NextResponse.redirect(new URL(next, request.url), { status: 303 });
    }
    (await getRequestLogger()).warn("oauth code exchange failed", { code: error.code });
  }

  const failure = new URL("/login", request.url);
  failure.searchParams.set("error", "oauth_failed");
  return NextResponse.redirect(failure, { status: 303 });
}
