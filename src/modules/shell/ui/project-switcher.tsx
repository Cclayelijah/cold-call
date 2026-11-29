"use client";

import { CheckIcon, ChevronsUpDownIcon, FolderIcon, LayersIcon } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { ShellProject } from "@/modules/shell/domain/shell";

export function ProjectSwitcher({ orgSlug, projects }: { orgSlug: string; projects: ShellProject[] }) {
  const params = useParams<{ projectSlug?: string }>();
  const current = projects.find((project) => project.slug === params.projectSlug);

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              aria-label={current ? `Project: ${current.name}. Switch project` : "Switch project"}
            >
              <FolderIcon className="size-4" aria-hidden />
              <span className="truncate">{current ? current.name : "All projects"}</span>
              <ChevronsUpDownIcon className="text-muted-foreground ml-auto size-4" aria-hidden />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" align="start">
            <DropdownMenuLabel className="text-muted-foreground text-xs">Projects</DropdownMenuLabel>
            {projects.length === 0 ? (
              <p className="text-muted-foreground px-2 py-1.5 text-sm">No projects you can access yet.</p>
            ) : (
              projects.map((project) => (
                <DropdownMenuItem key={project.id} asChild>
                  <Link href={`/o/${orgSlug}/projects/${project.slug}`}>
                    <span className="truncate">{project.name}</span>
                    {project.id === current?.id ? (
                      <CheckIcon className="ml-auto size-4" aria-label="Current" />
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              ))
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href={`/o/${orgSlug}/projects`}>
                <LayersIcon className="size-4" aria-hidden />
                All projects
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
