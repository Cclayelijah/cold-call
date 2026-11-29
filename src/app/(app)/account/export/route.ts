import { NextResponse } from "next/server";

import { getRequestLogger } from "@/lib/request-context";
import { createClient } from "@/lib/supabase/server";

/** Downloads the signed-in user's personal data (profile, memberships, sessions, security events). */
export async function GET() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  const { data, error } = await supabase.rpc("export_my_data");
  if (error) {
    (await getRequestLogger()).error("data export failed", { error });
    return NextResponse.json({ error: "Export failed." }, { status: 500 });
  }
  await supabase.rpc("record_user_event", { p_action: "account.data_exported" });

  const filename = `cold-call-complex-export-${new Date().toISOString().slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
    },
  });
}
