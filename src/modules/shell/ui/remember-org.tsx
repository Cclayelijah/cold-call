"use client";

import { useEffect } from "react";

import { LAST_ORG_COOKIE } from "@/modules/shell/domain/shell";

export function RememberOrg({ slug }: { slug: string }) {
  useEffect(() => {
    document.cookie = `${LAST_ORG_COOKIE}=${encodeURIComponent(slug)}; path=/; max-age=${60 * 60 * 24 * 180}; samesite=lax`;
  }, [slug]);
  return null;
}
