import { describe, expect, it } from "vitest";

import { activeNavItemId, NAV_ITEMS, navHref, visibleNavItems } from "@/modules/shell/domain/navigation";

describe("visibleNavItems", () => {
  it("never shows unimplemented modules, even with every permission", () => {
    const everything = new Set(NAV_ITEMS.flatMap((item) => (item.permission ? [item.permission] : [])));
    const visible = visibleNavItems(everything);
    expect(visible.every((item) => item.implemented)).toBe(true);
    expect(visible.map((item) => item.id)).not.toContain("calling");
  });

  it("hides permission-gated items the member lacks", () => {
    const ids = visibleNavItems(new Set()).map((item) => item.id);
    expect(ids).toContain("dashboard");
    expect(ids).toContain("settings");
    expect(ids).not.toContain("members");
    expect(ids).not.toContain("audit");
    expect(ids).not.toContain("projects");
  });

  it("shows gated items when the permission is held", () => {
    const ids = visibleNavItems(new Set(["members.view", "audit.view", "projects.view"])).map(
      (item) => item.id,
    );
    expect(ids).toEqual(expect.arrayContaining(["members", "audit", "projects"]));
  });
});

describe("activeNavItemId", () => {
  const items = NAV_ITEMS.filter((item) => item.implemented);

  it.each([
    ["/o/acme", "dashboard"],
    ["/o/acme/projects", "projects"],
    ["/o/acme/projects/outbound/settings", "projects"],
    ["/o/acme/settings", "settings"],
    ["/o/acme/settings/members", "members"],
    ["/o/acme/settings/roles/123", "roles"],
    ["/o/acme/settings/audit", "audit"],
  ])("%s highlights %s", (pathname, expected) => {
    expect(activeNavItemId(pathname, "acme", items)).toBe(expected);
  });

  it("does not match sibling prefixes or other organizations", () => {
    expect(activeNavItemId("/o/acme/projectsx", "acme", items)).toBeUndefined();
    expect(activeNavItemId("/o/other/projects", "acme", items)).toBeUndefined();
  });

  it("builds hrefs", () => {
    expect(navHref("acme", { path: "" })).toBe("/o/acme");
    expect(navHref("acme", { path: "settings/teams" })).toBe("/o/acme/settings/teams");
  });
});
