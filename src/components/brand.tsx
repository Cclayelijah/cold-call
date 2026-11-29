import { PhoneCall } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/utils";

export function BrandMark({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2 font-semibold tracking-tight", className)}
    >
      <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md">
        <PhoneCall className="size-4" aria-hidden />
      </span>
      <span>Cold Call Complex</span>
    </Link>
  );
}
