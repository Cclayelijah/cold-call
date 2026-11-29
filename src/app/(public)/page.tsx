import { Building2, FolderKanban, ShieldCheck, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: { absolute: "Cold Call Complex: Prospect. Connect. Convert. Scale." },
  description: "One workspace for sales teams to prospect, call, close and grow.",
};

const FOUNDATION = [
  {
    icon: Building2,
    title: "Organizations",
    body: "Separate workspaces for each company or client, with strict data isolation.",
  },
  {
    icon: Users,
    title: "Teams and roles",
    body: "Invite teammates, organize teams and grant exactly the access each person needs.",
  },
  {
    icon: FolderKanban,
    title: "Projects",
    body: "Group work by campaign, territory or client, with access limited to the right roles.",
  },
  {
    icon: ShieldCheck,
    title: "Security",
    body: "Two-step verification, session management, audit history and data export built in.",
  },
];

export default async function LandingPage({ searchParams }: PageProps<"/">) {
  const { account } = await searchParams;
  return (
    <div className="mx-auto max-w-5xl space-y-16 px-4 py-16">
      {account === "deleted" ? (
        <Alert role="status">
          <AlertDescription>
            Your account was deleted. Thank you for using Cold Call Complex.
          </AlertDescription>
        </Alert>
      ) : null}
      <section className="space-y-6 text-center">
        <p className="text-primary text-sm font-medium tracking-wide uppercase">
          Prospect. Connect. Convert. Scale.
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          The operating system for outbound sales teams
        </h1>
        <p className="text-muted-foreground mx-auto max-w-2xl text-lg text-balance">
          Cold Call Complex brings prospecting, calling, pipeline, campaigns and revenue into one secure
          workspace. We are building it in phases, starting with the workspace foundation your team needs
          today.
        </p>
        <div className="flex justify-center gap-3">
          <Button size="lg" asChild>
            <Link href="/signup">Create your workspace</Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/login">Sign in</Link>
          </Button>
        </div>
      </section>
      <section aria-labelledby="available-now" className="space-y-6">
        <h2 id="available-now" className="text-center text-xl font-semibold">
          Available now
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {FOUNDATION.map((item) => (
            <div key={item.title} className="space-y-2 rounded-lg border p-5">
              <item.icon className="text-primary size-5" aria-hidden />
              <h3 className="font-medium">{item.title}</h3>
              <p className="text-muted-foreground text-sm">{item.body}</p>
            </div>
          ))}
        </div>
        <p className="text-muted-foreground text-center text-sm">
          Contacts, calling, deals, campaigns and finance are on the roadmap and will appear in your workspace
          as they ship.
        </p>
      </section>
    </div>
  );
}
