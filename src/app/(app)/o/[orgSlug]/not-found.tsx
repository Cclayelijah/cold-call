import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";

export default function OrganizationNotFound() {
  return (
    <Empty className="m-6 border">
      <EmptyHeader>
        <EmptyTitle role="heading" aria-level={1}>
          Page not found
        </EmptyTitle>
        <EmptyDescription>
          This page does not exist or you do not have access to it. If you expected access, ask an
          administrator.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button asChild variant="outline">
          <Link href="/app">Go to your workspace</Link>
        </Button>
      </EmptyContent>
    </Empty>
  );
}
