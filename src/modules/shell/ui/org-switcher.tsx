"use client";

import { Building2Icon, CheckIcon, ChevronsUpDownIcon, PlusIcon } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar";
import type { ShellOrganization } from "@/modules/shell/domain/shell";

export function OrgSwitcher({
  current,
  organizations,
}: {
  current: ShellOrganization;
  organizations: ShellOrganization[];
}) {
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton size="lg" aria-label={`Organization: ${current.name}. Switch organization`}>
              <div className="bg-primary text-primary-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
                <Building2Icon className="size-4" aria-hidden />
              </div>
              <div className="grid min-w-0 flex-1 text-left leading-tight">
                <span className="truncate font-medium">{current.name}</span>
                <span className="text-muted-foreground truncate text-xs">
                  {current.status === "archived" ? "Archived" : "Organization"}
                </span>
              </div>
              <ChevronsUpDownIcon className="text-muted-foreground ml-auto size-4" aria-hidden />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64" align="start">
            <DropdownMenuLabel className="text-muted-foreground text-xs">Organizations</DropdownMenuLabel>
            {organizations.map((organization) => (
              <DropdownMenuItem key={organization.id} asChild>
                <Link href={`/o/${organization.slug}`}>
                  <span className="truncate">{organization.name}</span>
                  {organization.status === "archived" ? <Badge variant="outline">Archived</Badge> : null}
                  {organization.id === current.id ? (
                    <CheckIcon className="ml-auto size-4" aria-label="Current" />
                  ) : null}
                </Link>
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/organizations/new">
                <PlusIcon className="size-4" aria-hidden />
                Create organization
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
