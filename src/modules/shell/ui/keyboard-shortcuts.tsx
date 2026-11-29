"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Kbd } from "@/components/ui/kbd";
import type { ShellNavLink } from "@/modules/shell/domain/shell";
import { useShell } from "@/modules/shell/ui/shell-provider";

const SEQUENCE_TIMEOUT_MS = 1000;

/** "g" followed by a letter jumps to a page; only registered for pages the member can see. */
const GO_KEYS: Record<string, string> = {
  d: "dashboard",
  p: "projects",
  m: "members",
  t: "teams",
  r: "roles",
  a: "audit",
  s: "settings",
};

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) ||
    target.getAttribute("role") === "combobox"
  );
}

export function KeyboardShortcuts({ navigation }: { navigation: ShellNavLink[] }) {
  const router = useRouter();
  const { shortcutsOpen, setShortcutsOpen } = useShell();
  const pendingG = useRef<number | null>(null);
  const available = useMemo(
    () =>
      Object.entries(GO_KEYS)
        .map(([key, id]) => ({ key, link: navigation.find((link) => link.id === id) }))
        .filter((entry): entry is { key: string; link: ShellNavLink } => Boolean(entry.link)),
    [navigation],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) return;
      if (event.key === "?") {
        event.preventDefault();
        setShortcutsOpen(true);
        return;
      }
      if (pendingG.current !== null) {
        window.clearTimeout(pendingG.current);
        pendingG.current = null;
        const target = available.find((entry) => entry.key === event.key.toLowerCase());
        if (target) {
          event.preventDefault();
          router.push(target.link.href);
        }
        return;
      }
      if (event.key === "g") {
        pendingG.current = window.setTimeout(() => {
          pendingG.current = null;
        }, SEQUENCE_TIMEOUT_MS);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [available, router, setShortcutsOpen]);

  return (
    <Dialog open={shortcutsOpen} onOpenChange={setShortcutsOpen}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>Shortcuts are disabled while typing in a field.</DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-2 text-sm">
          <dt>Open command palette</dt>
          <dd>
            <Kbd>Ctrl</Kbd> <Kbd>K</Kbd>
          </dd>
          <dt>Show this help</dt>
          <dd>
            <Kbd>?</Kbd>
          </dd>
          {available.map(({ key, link }) => (
            <div key={key} className="contents">
              <dt>Go to {link.label.toLowerCase()}</dt>
              <dd>
                <Kbd>G</Kbd> <Kbd>{key.toUpperCase()}</Kbd>
              </dd>
            </div>
          ))}
        </dl>
      </DialogContent>
    </Dialog>
  );
}
