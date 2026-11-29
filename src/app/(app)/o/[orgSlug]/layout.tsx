import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { createClient } from "@/lib/supabase/server";
import { getAvatarUrl, getProfile } from "@/modules/identity/persistence/profile";
import { listRecentNotifications } from "@/modules/notifications/persistence/notifications";
import { NotificationsBell } from "@/modules/notifications/ui/notifications-bell";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { listMyOrganizations } from "@/modules/organizations/persistence/organizations";
import { listProjects } from "@/modules/projects/persistence/projects";
import { navHref, visibleNavItems } from "@/modules/shell/domain/navigation";
import type { ShellNavLink } from "@/modules/shell/domain/shell";
import { AppHeader } from "@/modules/shell/ui/app-header";
import { AppSidebar } from "@/modules/shell/ui/app-sidebar";
import { CommandPalette } from "@/modules/shell/ui/command-palette";
import { KeyboardShortcuts } from "@/modules/shell/ui/keyboard-shortcuts";
import { RememberOrg } from "@/modules/shell/ui/remember-org";
import { ShellProvider } from "@/modules/shell/ui/shell-provider";
import { UserMenu } from "@/modules/shell/ui/user-menu";

export default async function OrganizationLayout({ children, params }: LayoutProps<"/o/[orgSlug]">) {
  const { orgSlug } = await params;
  const context = await requireOrgContext(orgSlug);
  const supabase = await createClient();
  const canViewProjects = context.permissions.has("projects.view");

  const [organizations, projects, profile, notifications] = await Promise.all([
    listMyOrganizations(supabase),
    canViewProjects ? listProjects(supabase, context.organization.id) : Promise.resolve([]),
    getProfile(supabase, context.user.id),
    listRecentNotifications(supabase, context.user.id),
  ]);
  const avatarUrl = await getAvatarUrl(supabase, profile?.avatar_path ?? null);

  const navigation: ShellNavLink[] = visibleNavItems(context.permissions).map((item) => ({
    id: item.id,
    label: item.label,
    icon: item.icon,
    section: item.section,
    path: item.path,
    href: navHref(orgSlug, item),
  }));
  const shellProjects = projects.map(({ id, name, slug }) => ({ id, name, slug }));
  const organization = {
    id: context.organization.id,
    name: context.organization.name,
    slug: context.organization.slug,
    status: context.organization.status,
  };

  return (
    <ShellProvider>
      <SidebarProvider>
        <AppSidebar
          organization={organization}
          organizations={organizations.map(({ id, name, slug, status }) => ({ id, name, slug, status }))}
          projects={shellProjects}
          navigation={navigation}
          canViewProjects={canViewProjects}
        />
        <SidebarInset>
          <AppHeader archived={organization.status === "archived"}>
            <NotificationsBell userId={context.user.id} initial={notifications} />
            <UserMenu
              user={{
                id: context.user.id,
                email: context.user.email,
                displayName: profile?.display_name ?? null,
                avatarUrl,
              }}
            />
          </AppHeader>
          <div id="main" className="flex-1">
            {children}
          </div>
        </SidebarInset>
      </SidebarProvider>
      <CommandPalette
        orgId={organization.id}
        orgSlug={orgSlug}
        navigation={navigation}
        projects={shellProjects}
        canCreateProjects={context.permissions.has("projects.create")}
        canInviteMembers={context.permissions.has("members.invite")}
      />
      <KeyboardShortcuts navigation={navigation} />
      <RememberOrg slug={orgSlug} />
    </ShellProvider>
  );
}
