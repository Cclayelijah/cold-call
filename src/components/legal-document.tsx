import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function LegalDocument({
  title,
  version,
  children,
}: {
  title: string;
  version: string;
  children: ReactNode;
}) {
  return (
    <article className="mx-auto max-w-3xl space-y-6 px-4 py-12">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
        <p className="text-muted-foreground text-sm">Version {version}</p>
      </header>
      <Alert>
        <AlertTitle>Draft pending legal review</AlertTitle>
        <AlertDescription>
          This document is a working draft and has not yet been reviewed by counsel. It will be replaced
          before general availability.
        </AlertDescription>
      </Alert>
      <div className="[&_h2]:text-foreground [&_p]:text-muted-foreground [&_ul]:text-muted-foreground space-y-6 text-sm leading-relaxed [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1">
        {children}
      </div>
    </article>
  );
}
