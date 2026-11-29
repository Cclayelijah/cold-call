import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

import { getRequestLogger } from "@/lib/request-context";
import { createClient } from "@/lib/supabase/server";

const querySchema = z.object({
  org: z.uuid(),
  q: z.string().trim().max(100),
});

/**
 * Organization search for the command palette. `search_org` is SECURITY INVOKER, so Row Level
 * Security filters every result: hidden projects and other tenants never appear.
 */
export async function GET(request: NextRequest) {
  const parsed = querySchema.safeParse({
    org: request.nextUrl.searchParams.get("org"),
    q: request.nextUrl.searchParams.get("q") ?? "",
  });
  if (!parsed.success) return NextResponse.json({ error: "Invalid search." }, { status: 400 });

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

  if (parsed.data.q.length === 0)
    return NextResponse.json({ results: [] }, { headers: { "cache-control": "no-store" } });

  const { data, error } = await supabase.rpc("search_org", {
    p_org: parsed.data.org,
    p_query: parsed.data.q,
    p_limit: 8,
  });
  if (error) {
    (await getRequestLogger()).error("search failed", { error });
    return NextResponse.json({ error: "Search failed." }, { status: 500 });
  }
  return NextResponse.json({ results: data ?? [] }, { headers: { "cache-control": "no-store" } });
}
