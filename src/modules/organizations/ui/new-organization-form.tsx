"use client";

import { useRouter } from "next/navigation";

import { orgPath } from "@/lib/routes";
import { CreateOrganizationForm } from "@/modules/organizations/ui/create-organization-form";

export function NewOrganizationForm() {
  const router = useRouter();
  return <CreateOrganizationForm onCreated={(slug) => router.push(orgPath(slug))} />;
}
