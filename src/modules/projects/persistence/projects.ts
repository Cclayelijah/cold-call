import "server-only";

import { unwrap } from "@/lib/actions";
import type { ServerSupabaseClient } from "@/lib/supabase/server";
import type { GateMode } from "@/modules/authorization/domain/access";

export interface ProjectRow {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  status: "active" | "archived";
  gate_mode: GateMode;
  created_at: string;
  archived_at: string | null;
}

export interface ProjectDetail extends ProjectRow {
  settings: { time_zone: string; default_currency: string } | null;
  gate_role_ids: string[];
}

const PROJECT_COLUMNS =
  "id, organization_id, name, slug, description, status, gate_mode, created_at, archived_at";

export interface ProjectListRow extends ProjectRow {
  gate_role_ids: string[];
}

/** Projects the caller can access (RLS applies permission and role-gate checks). */
export async function listProjects(
  supabase: ServerSupabaseClient,
  orgId: string,
  options: { includeArchived?: boolean } = {},
): Promise<ProjectListRow[]> {
  let query = supabase
    .from("projects")
    .select(`${PROJECT_COLUMNS}, project_role_gates (role_id)`)
    .eq("organization_id", orgId);
  if (!options.includeArchived) query = query.eq("status", "active");
  const data = unwrap(await query.order("status").order("name"));
  return (data as unknown as Array<ProjectRow & { project_role_gates: Array<{ role_id: string }> }>).map(
    ({ project_role_gates: gates, ...project }) => ({
      ...project,
      gate_role_ids: gates.map((gate) => gate.role_id),
    }),
  );
}

export async function findProjectBySlug(
  supabase: ServerSupabaseClient,
  orgId: string,
  slug: string,
): Promise<ProjectDetail | null> {
  const data = unwrap(
    await supabase
      .from("projects")
      .select(
        `${PROJECT_COLUMNS}, project_settings (time_zone, default_currency), project_role_gates (role_id)`,
      )
      .eq("organization_id", orgId)
      .eq("slug", slug)
      .maybeSingle(),
  );
  if (!data) return null;
  const {
    project_settings: settings,
    project_role_gates: gates,
    ...project
  } = data as unknown as ProjectRow & {
    project_settings: ProjectDetail["settings"];
    project_role_gates: Array<{ role_id: string }>;
  };
  return { ...project, settings, gate_role_ids: gates.map((gate) => gate.role_id) };
}

export interface AccessPreviewEntry {
  member_id: string;
  user_id: string;
  display_name: string | null;
  email: string | null;
  can_view: boolean;
  reason: "missing_permission" | "admin_bypass" | "ungated" | "gate_satisfied" | "gate_failed";
}

export async function getProjectAccessPreview(
  supabase: ServerSupabaseClient,
  projectId: string,
): Promise<AccessPreviewEntry[]> {
  const data = unwrap(await supabase.rpc("project_access_preview", { p_project: projectId }));
  return (data as AccessPreviewEntry[] | null) ?? [];
}
