import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

interface UrlPaginationProps {
  pathname: string;
  searchParams: Record<string, string | undefined>;
  page: number;
  hasNextPage: boolean;
  label?: string;
}

function hrefFor(pathname: string, searchParams: Record<string, string | undefined>, page: number): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams))
    if (value && key !== "page") params.set(key, value);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

/** Server-side pagination through the `page` search parameter. */
export function UrlPagination({
  pathname,
  searchParams,
  page,
  hasNextPage,
  label = "Pagination",
}: UrlPaginationProps) {
  if (page <= 1 && !hasNextPage) return null;
  return (
    <nav aria-label={label} className="flex items-center justify-end gap-2">
      <span className="text-muted-foreground text-xs">Page {page}</span>
      {page > 1 ? (
        <Button asChild variant="outline" size="sm">
          <Link href={hrefFor(pathname, searchParams, page - 1)} rel="prev">
            <ChevronLeftIcon aria-hidden /> Previous
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          <ChevronLeftIcon aria-hidden /> Previous
        </Button>
      )}
      {hasNextPage ? (
        <Button asChild variant="outline" size="sm">
          <Link href={hrefFor(pathname, searchParams, page + 1)} rel="next">
            Next <ChevronRightIcon aria-hidden />
          </Link>
        </Button>
      ) : (
        <Button variant="outline" size="sm" disabled>
          Next <ChevronRightIcon aria-hidden />
        </Button>
      )}
    </nav>
  );
}

export function parsePage(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(raw ?? "1", 10);
  return Number.isFinite(page) && page > 0 && page < 10_000 ? page : 1;
}
