/**
 * Mirror of the `public.permissions` registry seeded in
 * supabase/migrations/20261118000100_foundation_schema.sql. The database is authoritative; this copy
 * drives UI labels and is checked for parity by tests/unit/permissions-registry.test.ts.
 */
export const PERMISSIONS = [
  {
    key: "organization.manage",
    category: "organization",
    privileged: true,
    label: "Manage organization",
    description: "Edit organization settings and security policy, archive the organization",
  },
  {
    key: "members.view",
    category: "members",
    privileged: false,
    label: "View members",
    description: "View the member directory",
  },
  {
    key: "members.invite",
    category: "members",
    privileged: true,
    label: "Invite members",
    description: "Invite members and manage pending invitations",
  },
  {
    key: "members.remove",
    category: "members",
    privileged: true,
    label: "Suspend and remove members",
    description: "Suspend, reactivate and remove members",
  },
  {
    key: "roles.manage",
    category: "roles",
    privileged: true,
    label: "Manage roles",
    description: "Create, edit and delete roles and assign roles to members",
  },
  {
    key: "teams.manage",
    category: "teams",
    privileged: false,
    label: "Manage teams",
    description: "Create, edit and delete teams and manage team membership",
  },
  {
    key: "projects.create",
    category: "projects",
    privileged: false,
    label: "Create projects",
    description: "Create projects",
  },
  {
    key: "projects.view",
    category: "projects",
    privileged: false,
    label: "View projects",
    description: "View projects (subject to role gates)",
  },
  {
    key: "projects.update",
    category: "projects",
    privileged: false,
    label: "Edit projects",
    description: "Edit project details and settings",
  },
  {
    key: "projects.delete",
    category: "projects",
    privileged: true,
    label: "Archive and delete projects",
    description: "Archive and delete projects",
  },
  {
    key: "projects.gates.manage",
    category: "projects",
    privileged: true,
    label: "Manage project gates",
    description: "Configure project role gates",
  },
  {
    key: "contacts.view",
    category: "crm",
    privileged: false,
    label: "View contacts",
    description: "View contacts and companies",
  },
  {
    key: "contacts.create",
    category: "crm",
    privileged: false,
    label: "Create contacts",
    description: "Create contacts and companies",
  },
  {
    key: "contacts.update",
    category: "crm",
    privileged: false,
    label: "Edit contacts",
    description: "Edit contacts and companies",
  },
  {
    key: "contacts.delete",
    category: "crm",
    privileged: false,
    label: "Delete contacts",
    description: "Delete or archive contacts and companies",
  },
  {
    key: "contacts.import",
    category: "crm",
    privileged: false,
    label: "Import contacts",
    description: "Import contacts and companies",
  },
  {
    key: "contacts.export",
    category: "crm",
    privileged: true,
    label: "Export contacts",
    description: "Export contacts and companies",
  },
  {
    key: "campaigns.manage",
    category: "sales_engagement",
    privileged: false,
    label: "Manage campaigns",
    description: "Manage campaigns, offers and scripts",
  },
  {
    key: "calls.make",
    category: "calling",
    privileged: false,
    label: "Make calls",
    description: "Place and receive calls",
  },
  {
    key: "calls.view",
    category: "calling",
    privileged: false,
    label: "View calls",
    description: "View call history",
  },
  {
    key: "calls.recordings.view",
    category: "calling",
    privileged: true,
    label: "Play recordings",
    description: "Play call recordings",
  },
  {
    key: "calls.monitor",
    category: "calling",
    privileged: true,
    label: "Monitor calls",
    description: "Monitor live calls",
  },
  {
    key: "deals.view",
    category: "sales",
    privileged: false,
    label: "View deals",
    description: "View opportunities and pipelines",
  },
  {
    key: "deals.manage",
    category: "sales",
    privileged: false,
    label: "Manage deals",
    description: "Create and update opportunities",
  },
  {
    key: "finance.view",
    category: "finance",
    privileged: false,
    label: "View finance",
    description: "View financial records",
  },
  {
    key: "finance.manage",
    category: "finance",
    privileged: true,
    label: "Manage finance",
    description: "Manage financial records",
  },
  {
    key: "social.manage",
    category: "marketing",
    privileged: false,
    label: "Manage social",
    description: "Manage social media accounts and posts",
  },
  {
    key: "integrations.manage",
    category: "administration",
    privileged: true,
    label: "Manage integrations",
    description: "Manage integrations, API keys and webhooks",
  },
  {
    key: "analytics.view",
    category: "analytics",
    privileged: false,
    label: "View analytics",
    description: "View dashboards and reports",
  },
  {
    key: "automations.manage",
    category: "automation",
    privileged: false,
    label: "Manage automations",
    description: "Manage automation workflows",
  },
  {
    key: "audit.view",
    category: "administration",
    privileged: true,
    label: "View audit log",
    description: "View audit logs",
  },
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number]["key"];
export type PermissionDefinition = (typeof PERMISSIONS)[number];

export const PERMISSION_CATEGORY_LABELS: Record<PermissionDefinition["category"], string> = {
  organization: "Organization",
  members: "Members",
  roles: "Roles",
  teams: "Teams",
  projects: "Projects",
  crm: "CRM",
  sales_engagement: "Sales engagement",
  calling: "Calling",
  sales: "Sales",
  finance: "Finance",
  marketing: "Marketing",
  administration: "Administration",
  analytics: "Analytics",
  automation: "Automation",
};

const KEYS = new Set<string>(PERMISSIONS.map((permission) => permission.key));

export function isPermissionKey(value: string): value is PermissionKey {
  return KEYS.has(value);
}

export function permissionsByCategory(): Array<{
  category: PermissionDefinition["category"];
  permissions: PermissionDefinition[];
}> {
  const groups = new Map<PermissionDefinition["category"], PermissionDefinition[]>();
  for (const permission of PERMISSIONS) {
    const group = groups.get(permission.category) ?? [];
    group.push(permission);
    groups.set(permission.category, group);
  }
  return [...groups.entries()].map(([category, permissions]) => ({ category, permissions }));
}
