"use client";

import { Lock } from "lucide-react";
import Link from "next/link";

import { DataTable, type DataTableColumn } from "@/components/data-table/data-table";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/format";
import { projectPath } from "@/lib/routes";

export interface ProjectListItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  status: "active" | "archived";
  gated: boolean;
  gateMode: "any" | "all";
  createdAt: string;
}

export function ProjectsTable({
  orgSlug,
  projects,
  timeZone,
}: {
  orgSlug: string;
  projects: ProjectListItem[];
  timeZone: string;
}) {
  const columns: DataTableColumn<ProjectListItem>[] = [
    {
      id: "name",
      header: "Project",
      cell: ({ row }) => (
        <div className="min-w-0">
          <Link href={projectPath(orgSlug, row.original.slug)} className="font-medium hover:underline">
            {row.original.name}
          </Link>
          {row.original.description ? (
            <p className="text-muted-foreground line-clamp-1 text-xs">{row.original.description}</p>
          ) : null}
        </div>
      ),
    },
    {
      id: "access",
      header: "Access",
      cell: ({ row }) =>
        row.original.gated ? (
          <Badge variant="outline">
            <Lock />
            Role-gated ({row.original.gateMode.toUpperCase()})
          </Badge>
        ) : (
          <span className="text-muted-foreground text-sm">Everyone with project access</span>
        ),
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge variant={row.original.status === "active" ? "secondary" : "outline"}>
          {row.original.status === "active" ? "Active" : "Archived"}
        </Badge>
      ),
    },
    {
      id: "created",
      header: "Created",
      cell: ({ row }) => (
        <time className="text-muted-foreground text-sm" dateTime={row.original.createdAt}>
          {formatDate(row.original.createdAt, timeZone)}
        </time>
      ),
    },
  ];

  return (
    <DataTable
      columns={columns}
      data={projects}
      getRowId={(project) => project.id}
      caption="Projects"
      empty="No projects to show."
      rowClassName={(project) => (project.status === "archived" ? "opacity-70" : undefined)}
    />
  );
}
