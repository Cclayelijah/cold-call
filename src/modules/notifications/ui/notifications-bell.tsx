"use client";

import { BellIcon, CheckCheckIcon } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { useAction } from "@/components/forms/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { createClient } from "@/lib/supabase/client";
import { markNotificationsReadAction } from "@/modules/notifications/application/actions";
import { mergeNotifications, type NotificationItem } from "@/modules/notifications/domain/types";

const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

function formatAge(iso: string): string {
  const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ["day", 86_400],
    ["hour", 3_600],
    ["minute", 60],
  ];
  for (const [unit, size] of units) {
    if (Math.abs(seconds) >= size) return relativeTime.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

export function NotificationsBell({ userId, initial }: { userId: string; initial: NotificationItem[] }) {
  const [items, setItems] = useState(initial);
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction();
  const unread = items.filter((item) => !item.read_at).length;

  useEffect(() => {
    // Realtime evaluates the notifications RLS policy for this user's JWT, so only their rows arrive.
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` },
        (payload) => setItems((current) => mergeNotifications(current, [payload.new as NotificationItem])),
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const markAllRead = () => {
    const readAt = new Date().toISOString();
    run(() => markNotificationsReadAction("all"), {
      onSuccess: () =>
        setItems((current) => current.map((item) => ({ ...item, read_at: item.read_at ?? readAt }))),
    });
  };

  const markOneRead = (id: string) => {
    setItems((current) =>
      current.map((item) => (item.id === id ? { ...item, read_at: new Date().toISOString() } : item)),
    );
    run(() => markNotificationsReadAction([id]));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <BellIcon className="size-4" aria-hidden />
          {unread > 0 ? (
            <Badge
              className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full px-1 text-[10px] tabular-nums"
              aria-hidden
            >
              {unread > 9 ? "9+" : unread}
            </Badge>
          ) : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <h2 className="text-sm font-medium">Notifications</h2>
          <Button variant="ghost" size="sm" onClick={markAllRead} disabled={pending || unread === 0}>
            <CheckCheckIcon className="size-4" aria-hidden />
            Mark all read
          </Button>
        </div>
        {items.length === 0 ? (
          <p className="text-muted-foreground px-3 py-8 text-center text-sm">You&apos;re all caught up.</p>
        ) : (
          <ScrollArea className="max-h-96">
            <ul className="divide-y" aria-live="polite">
              {items.map((item) => {
                const content = (
                  <>
                    <div className="flex items-start gap-2">
                      {!item.read_at ? (
                        <span
                          className="bg-primary mt-1.5 size-2 shrink-0 rounded-full"
                          aria-label="Unread"
                        />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-snug">{item.title}</p>
                        {item.body ? <p className="text-muted-foreground text-xs">{item.body}</p> : null}
                        <p className="text-muted-foreground mt-0.5 text-xs">{formatAge(item.created_at)}</p>
                      </div>
                    </div>
                  </>
                );
                return (
                  <li key={item.id}>
                    {item.link_path ? (
                      <Link
                        href={item.link_path}
                        className="hover:bg-muted focus-visible:bg-muted block px-3 py-2 focus-visible:outline-none"
                        onClick={() => {
                          if (!item.read_at) markOneRead(item.id);
                          setOpen(false);
                        }}
                      >
                        {content}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="hover:bg-muted focus-visible:bg-muted block w-full px-3 py-2 text-left focus-visible:outline-none"
                        onClick={() => !item.read_at && markOneRead(item.id)}
                      >
                        {content}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </ScrollArea>
        )}
      </PopoverContent>
    </Popover>
  );
}
