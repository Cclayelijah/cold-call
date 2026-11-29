import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import type { OrgAccess } from "@/modules/authorization/domain/access";
import type { PermissionKey } from "@/modules/authorization/domain/permissions";
import { requireActionUser, requireUser, type SessionUser } from "@/modules/identity/application/session";
import {
  findOrganizationBySlug,
  getMyOrgContext,
  type OrganizationRow,
} from "@/modules/organizations/persistence/organizations";
import { AppError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";

export interface OrgContext extends OrgAccess {
  user: SessionUser;
  organization: OrganizationRow;
  memberId: string;
  roleIds: readonly string[];
}

const loadOrgContext = cache(async (orgSlug: string, user: SessionUser): Promise<OrgContext | null> => {
  const supabase = await createClient();
  const organization = await findOrganizationBySlug(supabase, orgSlug);
  if (!organization) return null;
  const raw = await getMyOrgContext(supabase, organization.id);
  if (!raw) return null;
  return {
    user,
    organization,
    memberId: raw.member_id,
    roleIds: raw.role_ids,
    permissions: new Set(raw.permissions),
    mfaBlocked: new Set(raw.mfa_blocked_permissions),
    isOwner: raw.is_owner,
    isAdmin: raw.is_admin,
  };
});

/** For org-scoped pages: unknown organizations and non-members both render 404. */
export async function requireOrgContext(orgSlug: string): Promise<OrgContext> {
  const user = await requireUser(`/o/${orgSlug}`);
  const context = await loadOrgContext(orgSlug, user);
  if (!context) notFound();
  return context;
}

/** For org-scoped server actions. The RPC re-checks everything; this only fails fast. */
export async function requireOrgActionContext(
  orgSlug: string,
  permission?: PermissionKey,
): Promise<OrgContext> {
  const user = await requireActionUser();
  const context = await loadOrgContext(orgSlug, user);
  if (!context) throw new AppError("NOT_FOUND", "Organization not found.");
  if (permission) assertPermission(context, permission);
  return context;
}

export function assertPermission(context: OrgContext, permission: PermissionKey): void {
  if (context.permissions.has(permission)) return;
  if (context.mfaBlocked.has(permission)) {
    throw new AppError(
      "MFA_REQUIRED",
      "This organization requires multi-factor authentication for this action.",
    );
  }
  throw new AppError("FORBIDDEN", "You do not have permission to perform this action.");
}
