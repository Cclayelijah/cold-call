import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/** POST-only so sign-out cannot be triggered by a cross-site link or image. */
export async function POST(request: NextRequest) {
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: "Invalid origin." }, { status: 403 });
  }
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims?.sub) {
    await supabase.rpc("record_user_event", { p_action: "auth.signed_out" });
    await supabase.auth.signOut({ scope: "local" });
  }
  return NextResponse.redirect(new URL("/login", request.url), { status: 303 });
}
