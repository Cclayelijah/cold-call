import type { PermissionKey } from "@/modules/authorization/domain/permissions";

export type NavSection = "workspace" | "administration";

export type NavIcon =
  | "dashboard"
  | "projects"
  | "contacts"
  | "calling"
  | "deals"
  | "campaigns"
  | "finance"
  | "analytics"
  | "automations"
  | "members"
  | "teams"
  | "roles"
  | "audit"
  | "settings";

export interface NavItem {
  id: string;
  label: string;
  icon: NavIcon;
  section: NavSection;
  /** Path below /o/[orgSlug]; empty for the organization dashboard. */
  path: string;
  /** Required permission; omitted items are visible to every active member. */
  permission?: PermissionKey;
  /** Unbuilt modules stay in the registry for planning but are never rendered. */
  implemented: boolean;
  phase: number;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    icon: "dashboard",
    section: "workspace",
    path: "",
    implemented: true,
    phase: 1,
  },
  {
    id: "projects",
    label: "Projects",
    icon: "projects",
    section: "workspace",
    path: "projects",
    permission: "projects.view",
    implemented: true,
    phase: 1,
  },
  {
    id: "contacts",
    label: "Contacts",
    icon: "contacts",
    section: "workspace",
    path: "contacts",
    permission: "contacts.view",
    implemented: false,
    phase: 2,
  },
  {
    id: "calling",
    label: "Calling",
    icon: "calling",
    section: "workspace",
    path: "calling",
    permission: "calls.make",
    implemented: false,
    phase: 3,
  },
  {
    id: "deals",
    label: "Deals",
    icon: "deals",
    section: "workspace",
    path: "deals",
    permission: "deals.view",
    implemented: false,
    phase: 4,
  },
  {
    id: "campaigns",
    label: "Campaigns",
    icon: "campaigns",
    section: "workspace",
    path: "campaigns",
    permission: "campaigns.manage",
    implemented: false,
    phase: 5,
  },
  {
    id: "automations",
    label: "Automations",
    icon: "automations",
    section: "workspace",
    path: "automations",
    permission: "automations.manage",
    implemented: false,
    phase: 5,
  },
  {
    id: "finance",
    label: "Finance",
    icon: "finance",
    section: "workspace",
    path: "finance",
    permission: "finance.view",
    implemented: false,
    phase: 6,
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: "analytics",
    section: "workspace",
    path: "analytics",
    permission: "analytics.view",
    implemented: false,
    phase: 6,
  },
  {
    id: "members",
    label: "Members",
    icon: "members",
    section: "administration",
    path: "settings/members",
    permission: "members.view",
    implemented: true,
    phase: 1,
  },
  {
    id: "teams",
    label: "Teams",
    icon: "teams",
    section: "administration",
    path: "settings/teams",
    implemented: true,
    phase: 1,
  },
  {
    id: "roles",
    label: "Roles",
    icon: "roles",
    section: "administration",
    path: "settings/roles",
    implemented: true,
    phase: 1,
  },
  {
    id: "audit",
    label: "Audit log",
    icon: "audit",
    section: "administration",
    path: "settings/audit",
    permission: "audit.view",
    implemented: true,
    phase: 1,
  },
  {
    id: "settings",
    label: "Settings",
    icon: "settings",
    section: "administration",
    path: "settings",
    implemented: true,
    phase: 1,
  },
];

/** Items the member may see: implemented modules whose permission (if any) they currently hold. */
export function visibleNavItems(
  permissions: ReadonlySet<string>,
  items: readonly NavItem[] = NAV_ITEMS,
): NavItem[] {
  return items.filter((item) => item.implemented && (!item.permission || permissions.has(item.permission)));
}

export function navHref(orgSlug: string, item: Pick<NavItem, "path">): string {
  return item.path ? `/o/${orgSlug}/${item.path}` : `/o/${orgSlug}`;
}

/** The registry item that best matches a pathname (longest path prefix wins). */
export function activeNavItemId(
  pathname: string,
  orgSlug: string,
  items: ReadonlyArray<Pick<NavItem, "id" | "path">>,
): string | undefined {
  let best: Pick<NavItem, "id" | "path"> | undefined;
  for (const item of items) {
    const href = navHref(orgSlug, item);
    const matches =
      item.path === "" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
    if (matches && (!best || item.path.length > best.path.length)) best = item;
  }
  return best?.id;
}
