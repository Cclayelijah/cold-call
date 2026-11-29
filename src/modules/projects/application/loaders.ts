import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { createClient } from "@/lib/supabase/server";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { findProjectBySlug } from "@/modules/projects/persistence/projects";

/** Org context plus a project the caller can view; inaccessible and unknown projects render 404. */
export const requireProject = cache(async (orgSlug: string, projectSlug: string) => {
  const context = await requireOrgContext(orgSlug);
  if (!context.permissions.has("projects.view")) notFound();
  const project = await findProjectBySlug(await createClient(), context.organization.id, projectSlug);
  if (!project) notFound();
  return { context, project };
});
