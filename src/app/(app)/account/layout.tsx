import { ArrowLeft, LogOut } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { APP_HOME } from "@/lib/routes";
import { AccountNav } from "@/modules/identity/ui/account-nav";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-muted/40 min-h-svh">
      <header className="bg-background border-b">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          <BrandMark href={APP_HOME} />
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild>
              <Link href={APP_HOME}>
                <ArrowLeft />
                Back to workspace
              </Link>
            </Button>
            <form action="/auth/signout" method="post">
              <Button type="submit" variant="ghost" size="sm">
                <LogOut />
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 md:grid-cols-[200px_1fr]">
        <AccountNav />
        <main className="min-w-0 space-y-6">{children}</main>
      </div>
    </div>
  );
}
