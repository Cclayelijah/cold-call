"use client";

import { SearchIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useShell } from "@/modules/shell/ui/shell-provider";

export function AppHeader({ archived, children }: { archived: boolean; children: ReactNode }) {
  const { setPaletteOpen } = useShell();
  return (
    <header className="bg-background/95 supports-[backdrop-filter]:bg-background/80 sticky top-0 z-20 flex h-12 shrink-0 items-center gap-2 border-b px-3 backdrop-blur">
      <SidebarTrigger className="-ml-1" />
      <Separator orientation="vertical" className="mr-1 h-4" />
      <Button
        variant="outline"
        size="sm"
        className="text-muted-foreground w-full max-w-xs justify-start"
        onClick={() => setPaletteOpen(true)}
      >
        <SearchIcon className="size-4" aria-hidden />
        <span className="flex-1 text-left">Search…</span>
        <Kbd className="hidden sm:inline-flex">Ctrl K</Kbd>
      </Button>
      {archived ? (
        <span className="border-warning/40 bg-warning/10 text-warning rounded-md border px-2 py-0.5 text-xs">
          Archived — read only
        </span>
      ) : null}
      <div className="ml-auto flex items-center gap-1">{children}</div>
    </header>
  );
}
