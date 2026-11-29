import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";

export interface TeamRow {
  id: string;
  name: string;
  description: string | null;
  member_ids: string[];
}

/** Teams of an organization (RLS: active members). */
export async function listTeams(supabase: ServerSupabaseClient, orgId: string): Promise<TeamRow[]> {
  const data = unwrap(
    await supabase
      .from("teams")
      .select("id, name, description, team_members (member_id)")
      .eq("organization_id", orgId)
      .order("name"),
  );
  return (
    data as unknown as Array<Omit<TeamRow, "member_ids"> & { team_members: Array<{ member_id: string }> }>
  ).map(({ team_members: members, ...team }) => ({
    ...team,
    member_ids: members.map((member) => member.member_id),
  }));
}
