"use client";

import { Monitor } from "lucide-react";

import { useAction } from "@/components/forms/use-action";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  revokeSessionAction,
  signOutOtherSessionsAction,
} from "@/modules/identity/application/account-actions";

export interface SessionView {
  id: string;
  device: string;
  ip: string | null;
  lastActive: string;
  isCurrent: boolean;
  verified: boolean;
}

export function SessionsList({ sessions }: { sessions: SessionView[] }) {
  const revoke = useAction();
  const others = useAction();
  const hasOthers = sessions.some((session) => !session.isCurrent);

  return (
    <div className="space-y-4">
      <ul className="divide-y rounded-md border">
        {sessions.map((session) => (
          <li key={session.id} className="flex flex-wrap items-center gap-3 p-3">
            <Monitor className="text-muted-foreground size-5" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {session.device}
                {session.isCurrent ? <Badge>This device</Badge> : null}
                {session.verified ? <Badge variant="secondary">2-step verified</Badge> : null}
              </p>
              <p className="text-muted-foreground text-xs">
                {session.ip ? `${session.ip} · ` : null}Last active {session.lastActive}
              </p>
            </div>
            {!session.isCurrent ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={revoke.pending}
                onClick={() =>
                  revoke.run(() => revokeSessionAction(session.id), { success: "Session signed out." })
                }
              >
                Sign out
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
      {hasOthers ? (
        <Button
          type="button"
          variant="outline"
          disabled={others.pending}
          onClick={() =>
            others.run(() => signOutOtherSessionsAction(), { success: "Signed out of all other sessions." })
          }
        >
          Sign out all other sessions
        </Button>
      ) : null}
    </div>
  );
}
