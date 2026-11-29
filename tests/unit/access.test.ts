import { describe, expect, it } from "vitest";

import {
  can,
  canGrantRole,
  gatesSatisfied,
  heldPermissions,
  missingPermissions,
  needsMfaFor,
  type OrgAccess,
} from "@/modules/authorization/domain/access";
import { PERMISSIONS } from "@/modules/authorization/domain/permissions";

const ALL = PERMISSIONS.map((permission) => permission.key);

function access(permissions: string[], mfaBlocked: string[] = [], isOwner = false): OrgAccess {
  return { permissions: new Set(permissions), mfaBlocked: new Set(mfaBlocked), isOwner, isAdmin: false };
}

describe("gatesSatisfied", () => {
  it("allows everyone when a project has no gates", () => {
    expect(gatesSatisfied("any", [], [])).toBe(true);
    expect(gatesSatisfied("all", [], ["r1"])).toBe(true);
  });

  it("ANY requires at least one gate role", () => {
    expect(gatesSatisfied("any", ["r1", "r2"], ["r2"])).toBe(true);
    expect(gatesSatisfied("any", ["r1", "r2"], ["r3"])).toBe(false);
    expect(gatesSatisfied("any", ["r1"], [])).toBe(false);
  });

  it("ALL requires every gate role", () => {
    expect(gatesSatisfied("all", ["r1", "r2"], ["r1", "r2", "r3"])).toBe(true);
    expect(gatesSatisfied("all", ["r1", "r2"], ["r1"])).toBe(false);
  });
});

describe("missingPermissions", () => {
  it("returns the sorted, de-duplicated permissions the actor lacks", () => {
    const actor = new Set(["members.view", "projects.view"]);
    expect(missingPermissions(actor, ["roles.manage", "members.view", "audit.view", "roles.manage"])).toEqual(
      ["audit.view", "roles.manage"],
    );
  });

  it("returns nothing for a subset", () => {
    expect(missingPermissions(new Set(["a", "b"]), ["a"])).toEqual([]);
    expect(missingPermissions(new Set(), [])).toEqual([]);
  });
});

describe("access helpers", () => {
  it("treats MFA-blocked permissions as held but not usable", () => {
    const viewer = access(["members.view"], ["roles.manage"]);
    expect(can(viewer, "members.view")).toBe(true);
    expect(can(viewer, "roles.manage")).toBe(false);
    expect(needsMfaFor(viewer, "roles.manage")).toBe(true);
    expect([...heldPermissions(viewer)].sort()).toEqual(["members.view", "roles.manage"]);
  });
});

describe("canGrantRole", () => {
  const owner = { key: "owner", grants_all_permissions: true, permissions: [] };
  const administrator = { key: "administrator", grants_all_permissions: true, permissions: [] };
  const custom = { key: null, grants_all_permissions: false, permissions: ["members.view", "projects.view"] };

  it("only owners may grant Owner", () => {
    expect(canGrantRole({ held: new Set(ALL), isOwner: false }, owner, ALL)).toBe(false);
    expect(canGrantRole({ held: new Set(ALL), isOwner: true }, owner, ALL)).toBe(true);
  });

  it("all-permission roles require the actor to hold every permission", () => {
    expect(canGrantRole({ held: new Set(ALL), isOwner: false }, administrator, ALL)).toBe(true);
    expect(canGrantRole({ held: new Set(ALL.slice(1)), isOwner: false }, administrator, ALL)).toBe(false);
  });

  it("custom roles require a permission subset", () => {
    expect(
      canGrantRole(
        { held: new Set(["members.view", "projects.view", "teams.manage"]), isOwner: false },
        custom,
        ALL,
      ),
    ).toBe(true);
    expect(canGrantRole({ held: new Set(["members.view"]), isOwner: false }, custom, ALL)).toBe(false);
  });
});
