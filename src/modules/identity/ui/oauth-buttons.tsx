"use client";

import { useAction } from "@/components/forms/use-action";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import { signInWithOAuthAction } from "@/modules/identity/application/auth-actions";

interface OAuthButtonsProps {
  google: boolean;
  microsoft: boolean;
  next?: string;
}

/** Rendered only for providers enabled by environment flags. */
export function OAuthButtons({ google, microsoft, next }: OAuthButtonsProps) {
  const { pending, run } = useAction();
  if (!google && !microsoft) return null;
  return (
    <div className="space-y-4">
      <FieldSeparator>or</FieldSeparator>
      <div className="grid gap-2">
        {google ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => signInWithOAuthAction("google", next))}
          >
            Continue with Google
          </Button>
        ) : null}
        {microsoft ? (
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => run(() => signInWithOAuthAction("azure", next))}
          >
            Continue with Microsoft
          </Button>
        ) : null}
      </div>
    </div>
  );
}
