import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { parsePage, UrlPagination } from "@/components/data-table/url-pagination";
import { PageContainer, PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { orgPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import {
  AUDIT_ACTION_FILTERS,
  auditMetadataEntries,
  describeAuditAction,
  isAuditActionFilter,
} from "@/modules/audit/domain/actions";
import { listAuditLogs } from "@/modules/audit/persistence/audit";
import { getViewerTimeZone } from "@/modules/identity/application/viewer";
import { requireOrgContext } from "@/modules/organizations/application/context";
import { getProfileSummaries } from "@/modules/organizations/persistence/members";

export const metadata: Metadata = { title: "Audit log" };

const PAGE_SIZE = 50;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function filterHref(pathname: string, params: { action?: string; actor?: string }): string {
  const query = new URLSearchParams();
  if (params.action) query.set("action", params.action);
  if (params.actor) query.set("actor", params.actor);
  const search = query.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export default async function AuditPage({ params, searchParams }: PageProps<"/o/[orgSlug]/settings/audit">) {
  const { orgSlug } = await params;
  const query = await searchParams;
  const context = await requireOrgContext(orgSlug);
  if (!context.permissions.has("audit.view")) notFound();

  const action = isAuditActionFilter(query.action) ? query.action : undefined;
  const actor = typeof query.actor === "string" && UUID_PATTERN.test(query.actor) ? query.actor : undefined;
  const page = parsePage(query.page);
  const pathname = orgPath(orgSlug, "settings", "audit");

  const supabase = await createClient();
  const [{ rows, total }, timeZone] = await Promise.all([
    listAuditLogs(supabase, context.organization.id, page, PAGE_SIZE, { action, actorUserId: actor }),
    getViewerTimeZone(context.user.id),
  ]);
  const actors = await getProfileSummaries(
    supabase,
    [...rows.map((row) => row.actor_user_id), actor].filter((id): id is string => Boolean(id)),
  );
  const actorName = (id: string | null) => {
    if (!id) return "System";
    const profile = actors.get(id);
    return profile?.display_name || profile?.email || "Former member";
  };

  return (
    <PageContainer>
      <PageHeader
        title="Audit log"
        description="Security-relevant changes in this organization. Entries cannot be edited or deleted."
      />
      <nav aria-label="Filter by area" className="flex flex-wrap items-center gap-2">
        <Button asChild size="sm" variant={action ? "outline" : "secondary"}>
          <Link href={filterHref(pathname, { actor })}>All</Link>
        </Button>
        {AUDIT_ACTION_FILTERS.map((filter) => (
          <Button
            key={filter.value}
            asChild
            size="sm"
            variant={action === filter.value ? "secondary" : "outline"}
          >
            <Link
              href={filterHref(pathname, { action: filter.value, actor })}
              aria-current={action === filter.value ? "true" : undefined}
            >
              {filter.label}
            </Link>
          </Button>
        ))}
        {actor ? (
          <Badge variant="secondary" className="gap-2">
            Actor: {actorName(actor)}
            <Link href={filterHref(pathname, { action })} className="underline">
              Clear
            </Link>
          </Badge>
        ) : null}
      </nav>
      <div className="overflow-x-auto rounded-md border">
        <Table>
          <caption className="sr-only">Audit log entries, newest first</caption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-48">When</TableHead>
              <TableHead>Actor</TableHead>
              <TableHead>Event</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground h-24 text-center">
                  No audit entries match.
                </TableCell>
              </TableRow>
            ) : null}
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="text-muted-foreground text-sm whitespace-nowrap">
                  {formatDateTime(row.created_at, timeZone)}
                </TableCell>
                <TableCell className="text-sm">
                  {row.actor_user_id ? (
                    <Link
                      href={filterHref(pathname, { action, actor: row.actor_user_id })}
                      className="hover:underline"
                    >
                      {actorName(row.actor_user_id)}
                    </Link>
                  ) : (
                    actorName(null)
                  )}
                </TableCell>
                <TableCell className="text-sm">
                  <p>{describeAuditAction(row.action)}</p>
                  <p className="text-muted-foreground font-mono text-xs">{row.action}</p>
                </TableCell>
                <TableCell className="text-muted-foreground text-xs">
                  <dl className="grid grid-cols-[auto_1fr] gap-x-2">
                    {auditMetadataEntries(row.metadata).map(([key, value]) => (
                      <div key={key} className="contents">
                        <dt className="capitalize">{key}</dt>
                        <dd className="truncate">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">{total} entries</p>
        <UrlPagination
          pathname={pathname}
          searchParams={{ action, actor }}
          page={page}
          hasNextPage={page * PAGE_SIZE < total}
          label="Audit log pages"
        />
      </div>
    </PageContainer>
  );
}
