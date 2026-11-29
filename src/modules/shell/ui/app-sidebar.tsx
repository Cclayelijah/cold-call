"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import { activeNavItemId, type NavSection } from "@/modules/shell/domain/navigation";
import type { ShellNavLink, ShellOrganization, ShellProject } from "@/modules/shell/domain/shell";
import { NavIconGlyph } from "@/modules/shell/ui/nav-icon";
import { OrgSwitcher } from "@/modules/shell/ui/org-switcher";
import { ProjectSwitcher } from "@/modules/shell/ui/project-switcher";

const SECTION_LABELS: Record<NavSection, string> = {
  workspace: "Workspace",
  administration: "Administration",
};

interface AppSidebarProps {
  organization: ShellOrganization;
  organizations: ShellOrganization[];
  projects: ShellProject[];
  navigation: ShellNavLink[];
  canViewProjects: boolean;
}

export function AppSidebar({
  organization,
  organizations,
  projects,
  navigation,
  canViewProjects,
}: AppSidebarProps) {
  const pathname = usePathname();
  const activeId = activeNavItemId(pathname, organization.slug, navigation);
  const sections = (Object.keys(SECTION_LABELS) as NavSection[])
    .map((section) => ({ section, links: navigation.filter((link) => link.section === section) }))
    .filter((group) => group.links.length > 0);

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <OrgSwitcher current={organization} organizations={organizations} />
        {canViewProjects ? <ProjectSwitcher orgSlug={organization.slug} projects={projects} /> : null}
      </SidebarHeader>
      <SidebarContent>
        {sections.map(({ section, links }) => (
          <SidebarGroup key={section}>
            <SidebarGroupLabel>{SECTION_LABELS[section]}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {links.map((link) => (
                  <SidebarMenuItem key={link.id}>
                    <SidebarMenuButton asChild isActive={link.id === activeId} tooltip={link.label}>
                      <Link href={link.href} aria-current={link.id === activeId ? "page" : undefined}>
                        <NavIconGlyph icon={link.icon} />
                        <span>{link.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>
      <SidebarFooter>
        <p className="text-muted-foreground px-2 text-xs group-data-[collapsible=icon]:hidden">
          Prospect. Connect. Convert. Scale.
        </p>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
