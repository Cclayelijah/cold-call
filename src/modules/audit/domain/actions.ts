export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "organization.created": "Created the organization",
  "organization.updated": "Updated organization settings",
  "organization.status_changed": "Changed organization status",
  "organization.ownership_transferred": "Transferred ownership",
  "invitation.created": "Invited a member",
  "invitation.regenerated": "Resent an invitation",
  "invitation.revoked": "Revoked an invitation",
  "invitation.accepted": "Accepted an invitation",
  "member.roles_updated": "Changed member roles",
  "member.suspended": "Suspended a member",
  "member.reactivated": "Reactivated a member",
  "member.removed": "Removed a member",
  "member.left": "Left the organization",
  "role.created": "Created a role",
  "role.updated": "Updated a role",
  "role.deleted": "Deleted a role",
  "team.created": "Created a team",
  "team.updated": "Updated a team",
  "team.members_updated": "Changed team members",
  "team.deleted": "Deleted a team",
  "project.created": "Created a project",
  "project.updated": "Updated a project",
  "project.gates_updated": "Changed project access gates",
  "project.status_changed": "Changed project status",
  "project.deleted": "Deleted a project",
};

/** Filter chips on the audit page; each matches an action prefix. */
export const AUDIT_ACTION_FILTERS = [
  { value: "organization.", label: "Organization" },
  { value: "invitation.", label: "Invitations" },
  { value: "member.", label: "Members" },
  { value: "role.", label: "Roles" },
  { value: "team.", label: "Teams" },
  { value: "project.", label: "Projects" },
] as const;

export function isAuditActionFilter(value: unknown): value is (typeof AUDIT_ACTION_FILTERS)[number]["value"] {
  return AUDIT_ACTION_FILTERS.some((filter) => filter.value === value);
}

export function describeAuditAction(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

/** Scalar metadata entries suitable for display; nested values are summarized. */
export function auditMetadataEntries(metadata: Record<string, unknown>): Array<[string, string]> {
  return Object.entries(metadata).map(([key, value]) => {
    const label = key.replaceAll("_", " ");
    if (value === null || value === undefined) return [label, "none"];
    if (Array.isArray(value)) return [label, `${value.length} item${value.length === 1 ? "" : "s"}`];
    if (typeof value === "object") return [label, "details"];
    return [label, String(value)];
  });
}
