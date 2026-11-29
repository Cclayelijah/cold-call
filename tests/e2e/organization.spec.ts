import { expect, test } from "@playwright/test";

import { createOrganization, createUser } from "./support/supabase";
import { expectNotFound, signIn } from "./support/ui";

test("owner invites a member, roles take effect immediately, other tenants stay invisible", async ({
  browser,
}) => {
  const owner = await createUser("Olivia Owner");
  const member = await createUser("Max Member");
  const outsider = await createUser("Oscar Outsider");
  const org = await createOrganization(owner, "Olivia Sales");
  const otherOrg = await createOrganization(outsider, "Oscar Sales");

  const ownerPage = await (await browser.newContext()).newPage();
  const memberPage = await (await browser.newContext()).newPage();

  // Invite from the members page; the link is shown once because email delivery is disabled in tests.
  await signIn(ownerPage, owner.email, owner.password, `/o/${org.slug}/settings/members?invite=1`);
  const dialog = ownerPage.getByRole("dialog", { name: "Invite a member" });
  await dialog.getByLabel("Email address").fill(member.email);
  await dialog.getByRole("button", { name: "Send invitation" }).click();
  const inviteUrl = await dialog.getByRole("textbox", { name: "Invitation link" }).inputValue();
  const invitePath = new URL(inviteUrl).pathname;
  expect(invitePath).toMatch(/^\/invite\/[0-9a-f]{64}$/);

  // The outsider cannot use someone else's invitation.
  const outsiderPage = await (await browser.newContext()).newPage();
  await signIn(outsiderPage, outsider.email, outsider.password, invitePath);
  await expect(outsiderPage.getByText(/sent to/)).toBeVisible();
  await expect(outsiderPage.getByRole("button", { name: "Accept invitation" })).toHaveCount(0);

  await signIn(memberPage, member.email, member.password, invitePath);
  await memberPage.getByRole("button", { name: "Accept invitation" }).click();
  await expect(memberPage).toHaveURL(new RegExp(`/o/${org.slug}$`));

  // A plain member cannot reach administrative pages or another tenant.
  await expectNotFound(memberPage, `/o/${org.slug}/settings/audit`);
  await expectNotFound(memberPage, `/o/${otherOrg.slug}`);
  await expectNotFound(ownerPage, `/o/${otherOrg.slug}/settings/members`);

  // Create a role in the permission matrix and grant it.
  await ownerPage.goto(`/o/${org.slug}/settings/roles/new`);
  await ownerPage.getByLabel("Role name").fill("Auditors");
  await ownerPage.getByLabel(/View audit log/).check();
  await ownerPage.getByRole("button", { name: "Create role" }).click();
  await expect(ownerPage.getByRole("heading", { name: "Auditors" })).toBeVisible();

  await ownerPage.goto(`/o/${org.slug}/settings/members`);
  await ownerPage.getByRole("button", { name: "Actions for Max Member" }).click();
  await ownerPage.getByRole("menuitem", { name: "Change roles" }).click();
  const rolesDialog = ownerPage.getByRole("dialog", { name: "Roles for Max Member" });
  await rolesDialog.getByLabel("Auditors").check();
  await rolesDialog.getByRole("button", { name: "Save roles" }).click();
  await expect(rolesDialog).toBeHidden();

  await memberPage.goto(`/o/${org.slug}/settings/audit`);
  await expect(memberPage.getByRole("heading", { name: "Audit log" })).toBeVisible();
  await expect(memberPage.getByText("Accepted an invitation")).toBeVisible();

  // Suspension revokes access on the next request.
  await ownerPage.getByRole("button", { name: "Actions for Max Member" }).click();
  await ownerPage.getByRole("menuitem", { name: "Suspend" }).click();
  await ownerPage.getByRole("alertdialog").getByRole("button", { name: "Suspend" }).click();
  await expect(ownerPage.getByText("Suspended", { exact: true })).toBeVisible();
  await expectNotFound(memberPage, `/o/${org.slug}`);
});

test("project role gates hide gated projects from members without the role", async ({ browser }) => {
  const owner = await createUser("Gina Gatekeeper");
  const member = await createUser("Pat Prospector");
  const org = await createOrganization(owner, "Gina Sales");
  const { data: roles } = await owner.client
    .from("roles")
    .select("id, key")
    .eq("organization_id", org.id)
    .throwOnError();
  const memberRoleId = roles.find((role) => role.key === "member")!.id;
  const managerRoleId = roles.find((role) => role.key === "manager")!.id;
  const { data: invitation } = await owner.client
    .rpc("create_invitation", { p_org: org.id, p_email: member.email, p_role_ids: [memberRoleId] })
    .throwOnError();
  await member.client
    .rpc("accept_invitation", { p_token: (invitation as { token: string }).token })
    .throwOnError();
  const { data: projectId } = await owner.client
    .rpc("create_project", {
      p_org: org.id,
      p_name: "Enterprise Pipeline",
      p_slug: "enterprise",
      p_description: "",
      p_time_zone: "UTC",
    })
    .throwOnError();
  await owner.client
    .rpc("set_project_gates", { p_project: projectId as string, p_mode: "any", p_role_ids: [managerRoleId] })
    .throwOnError();

  const page = await (await browser.newContext()).newPage();
  await signIn(page, member.email, member.password, `/o/${org.slug}/projects`);
  await expect(page.getByRole("heading", { name: "Projects" })).toBeVisible();
  await expect(page.getByText("Enterprise Pipeline")).toHaveCount(0);
  await expectNotFound(page, `/o/${org.slug}/projects/enterprise`);

  await owner.client
    .rpc("set_project_gates", { p_project: projectId as string, p_mode: "any", p_role_ids: [] })
    .throwOnError();
  await page.goto(`/o/${org.slug}/projects`);
  await expect(page.getByText("Enterprise Pipeline")).toBeVisible();
});
