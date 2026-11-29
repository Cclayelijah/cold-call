"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/account", label: "Profile" },
  { href: "/account/security", label: "Security" },
  { href: "/account/preferences", label: "Preferences" },
  { href: "/account/privacy", label: "Privacy & data" },
] as const;

export function AccountNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account settings" className="flex gap-1 overflow-x-auto md:flex-col">
      {LINKS.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "text-muted-foreground hover:bg-accent hover:text-foreground rounded-md px-3 py-2 text-sm whitespace-nowrap",
              active && "bg-accent text-foreground font-medium",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
