"use client";

import { useQuery } from "@tanstack/react-query";
import {
  FolderIcon,
  MonitorIcon,
  MoonIcon,
  SunIcon,
  UserIcon,
  UserPlusIcon,
  UsersRoundIcon,
  PlusIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useDeferredValue, useEffect, useState } from "react";

import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { Spinner } from "@/components/ui/spinner";
import type { ShellNavLink, ShellProject } from "@/modules/shell/domain/shell";
import { NavIconGlyph } from "@/modules/shell/ui/nav-icon";
import { useShell } from "@/modules/shell/ui/shell-provider";

interface SearchResult {
  kind: "project" | "member" | "team";
  id: string;
  title: string;
  subtitle: string | null;
  slug: string | null;
}

interface CommandPaletteProps {
  orgId: string;
  orgSlug: string;
  navigation: ShellNavLink[];
  projects: ShellProject[];
  canCreateProjects: boolean;
  canInviteMembers: boolean;
}

function resultHref(orgSlug: string, result: SearchResult): string {
  switch (result.kind) {
    case "project":
      return `/o/${orgSlug}/projects/${result.slug}`;
    case "member":
      return `/o/${orgSlug}/settings/members?member=${result.id}`;
    case "team":
      return `/o/${orgSlug}/settings/teams?team=${result.id}`;
    default: {
      const exhaustive: never = result.kind;
      throw new Error(`Unknown search result kind: ${String(exhaustive)}`);
    }
  }
}

function SearchResultIcon({ kind }: { kind: SearchResult["kind"] }) {
  switch (kind) {
    case "project":
      return <FolderIcon aria-hidden />;
    case "member":
      return <UserIcon aria-hidden />;
    case "team":
      return <UsersRoundIcon aria-hidden />;
    default: {
      const exhaustive: never = kind;
      throw new Error(`Unknown search result kind: ${String(exhaustive)}`);
    }
  }
}

async function fetchSearch(orgId: string, query: string, signal: AbortSignal): Promise<SearchResult[]> {
  const response = await fetch(`/api/search?org=${orgId}&q=${encodeURIComponent(query)}`, { signal });
  if (!response.ok) throw new Error("Search failed");
  const body = (await response.json()) as { results: SearchResult[] };
  return body.results;
}

export function CommandPalette({
  orgId,
  orgSlug,
  navigation,
  projects,
  canCreateProjects,
  canInviteMembers,
}: CommandPaletteProps) {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { paletteOpen, setPaletteOpen } = useShell();
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query.trim());

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        setPaletteOpen(!paletteOpen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paletteOpen, setPaletteOpen]);

  const search = useQuery({
    queryKey: ["search", orgId, deferredQuery],
    queryFn: ({ signal }) => fetchSearch(orgId, deferredQuery, signal),
    enabled: paletteOpen && deferredQuery.length >= 2,
    staleTime: 10_000,
  });

  const go = (href: string) => {
    setPaletteOpen(false);
    setQuery("");
    router.push(href);
  };
  const runAndClose = (fn: () => void) => {
    fn();
    setPaletteOpen(false);
  };

  const localProjectIds = new Set(projects.map((project) => project.id));
  const remoteResults = (search.data ?? []).filter((result) => !localProjectIds.has(result.id));

  return (
    <CommandDialog
      open={paletteOpen}
      onOpenChange={(open) => {
        setPaletteOpen(open);
        if (!open) setQuery("");
      }}
      title="Command palette"
      description="Search projects, people and teams, or jump to a page."
    >
      <CommandInput placeholder="Search or jump to…" value={query} onValueChange={setQuery} />
      <CommandList>
        <CommandEmpty>{search.isFetching ? "Searching…" : "No results."}</CommandEmpty>

        {search.isFetching ? (
          <div className="text-muted-foreground flex items-center gap-2 px-3 py-2 text-xs" role="status">
            <Spinner className="size-3" /> Searching
          </div>
        ) : null}
        {search.isError ? (
          <p className="text-destructive px-3 py-2 text-xs" role="alert">
            Search is unavailable right now.
          </p>
        ) : null}

        {remoteResults.length > 0 ? (
          <CommandGroup heading="Search results">
            {remoteResults.map((result) => (
              <CommandItem
                key={`${result.kind}-${result.id}`}
                value={`${result.kind} ${result.title} ${result.subtitle ?? ""}`}
                onSelect={() => go(resultHref(orgSlug, result))}
              >
                <SearchResultIcon kind={result.kind} />
                <span className="truncate">{result.title}</span>
                {result.subtitle ? (
                  <span className="text-muted-foreground ml-auto truncate text-xs">{result.subtitle}</span>
                ) : null}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        {projects.length > 0 ? (
          <CommandGroup heading="Projects">
            {projects.map((project) => (
              <CommandItem
                key={project.id}
                value={`project ${project.name} ${project.slug}`}
                onSelect={() => go(`/o/${orgSlug}/projects/${project.slug}`)}
              >
                <FolderIcon aria-hidden />
                {project.name}
              </CommandItem>
            ))}
          </CommandGroup>
        ) : null}

        <CommandGroup heading="Go to">
          {navigation.map((link) => (
            <CommandItem key={link.id} value={`go ${link.label}`} onSelect={() => go(link.href)}>
              <NavIconGlyph icon={link.icon} />
              {link.label}
            </CommandItem>
          ))}
          <CommandItem value="go account profile" onSelect={() => go("/account")}>
            <UserIcon aria-hidden />
            Account settings
          </CommandItem>
        </CommandGroup>

        <CommandSeparator />
        <CommandGroup heading="Actions">
          {canCreateProjects ? (
            <CommandItem value="create new project" onSelect={() => go(`/o/${orgSlug}/projects?create=1`)}>
              <PlusIcon aria-hidden />
              Create project
            </CommandItem>
          ) : null}
          {canInviteMembers ? (
            <CommandItem value="invite member" onSelect={() => go(`/o/${orgSlug}/settings/members?invite=1`)}>
              <UserPlusIcon aria-hidden />
              Invite member
            </CommandItem>
          ) : null}
          <CommandItem value="theme light" onSelect={() => runAndClose(() => setTheme("light"))}>
            <SunIcon aria-hidden />
            Use light theme
          </CommandItem>
          <CommandItem value="theme dark" onSelect={() => runAndClose(() => setTheme("dark"))}>
            <MoonIcon aria-hidden />
            Use dark theme
          </CommandItem>
          <CommandItem value="theme system" onSelect={() => runAndClose(() => setTheme("system"))}>
            <MonitorIcon aria-hidden />
            Use system theme
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}
