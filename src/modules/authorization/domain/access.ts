import type { PermissionKey } from "./permissions";

/** The caller's effective access in one organization, as computed live by `my_org_context`. */
export interface OrgAccess {
  permissions: ReadonlySet<string>;
  mfaBlocked: ReadonlySet<string>;
  isOwner: boolean;
  isAdmin: boolean;
}

export function can(access: OrgAccess, permission: PermissionKey): boolean {
  return access.permissions.has(permission);
}

/** True when the permission is held but blocked until the session is MFA-verified. */
export function needsMfaFor(access: OrgAccess, permission: PermissionKey): boolean {
  return access.mfaBlocked.has(permission);
}

/** Anti-escalation rule (mirrors the database): requested permissions must be a subset of the actor's. */
export function missingPermissions(actor: ReadonlySet<string>, requested: Iterable<string>): string[] {
  return [...new Set(requested)].filter((permission) => !actor.has(permission)).sort();
}

/** Every permission the actor holds, including ones blocked until MFA verification. */
export function heldPermissions(access: OrgAccess): Set<string> {
  return new Set([...access.permissions, ...access.mfaBlocked]);
}

export interface GrantableRole {
  key: string | null;
  grants_all_permissions: boolean;
  permissions: readonly string[];
}

/** Mirrors private.can_grant_roles: only owners grant Owner, and a role's permissions must be a subset of the actor's. */
export function canGrantRole(
  actor: { held: ReadonlySet<string>; isOwner: boolean },
  role: GrantableRole,
  allPermissions: readonly string[],
): boolean {
  if (role.key === "owner" && !actor.isOwner) return false;
  const granted = role.grants_all_permissions ? allPermissions : role.permissions;
  return missingPermissions(actor.held, granted).length === 0;
}

export type GateMode = "any" | "all";

/**
 * Role-gate evaluation (mirrors authz.project_gates_satisfied). Gates only restrict visibility; the
 * member must still hold projects.view, and owners/administrators bypass gates.
 */
export function gatesSatisfied(
  mode: GateMode,
  gateRoleIds: readonly string[],
  memberRoleIds: readonly string[],
): boolean {
  if (gateRoleIds.length === 0) return true;
  const held = new Set(memberRoleIds);
  switch (mode) {
    case "any":
      return gateRoleIds.some((roleId) => held.has(roleId));
    case "all":
      return gateRoleIds.every((roleId) => held.has(roleId));
    default: {
      const exhaustive: never = mode;
      throw new Error(`Unknown gate mode: ${String(exhaustive)}`);
    }
  }
}
