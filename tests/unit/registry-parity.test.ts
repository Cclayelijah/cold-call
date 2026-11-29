import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { RESERVED_SLUGS } from "@/lib/slug";
import { AUDIT_ACTION_LABELS } from "@/modules/audit/domain/actions";
import { PERMISSIONS } from "@/modules/authorization/domain/permissions";
import { describeSecurityEvent } from "@/modules/identity/domain/user-agent";

const MIGRATIONS_DIR = path.join(process.cwd(), "supabase", "migrations");
const sql = readdirSync(MIGRATIONS_DIR)
  .filter((file) => file.endsWith(".sql"))
  .sort()
  .map((file) => readFileSync(path.join(MIGRATIONS_DIR, file), "utf8"))
  .join("\n");

function permissionSeed(): Array<{
  key: string;
  category: string;
  description: string;
  privileged: boolean;
}> {
  const block =
    /insert into public\.permissions \(key, category, description, is_privileged, sort_order\) values([\s\S]*?);/.exec(
      sql,
    )?.[1];
  if (!block) throw new Error("permissions seed not found");
  return [...block.matchAll(/\('([^']+)', '([^']+)', '((?:[^']|'')*)', (true|false), \d+\)/g)].map(
    (match) => ({
      key: match[1]!,
      category: match[2]!,
      description: match[3]!.replaceAll("''", "'"),
      privileged: match[4] === "true",
    }),
  );
}

describe("permission registry", () => {
  it("matches the database seed exactly", () => {
    const seed = permissionSeed();
    expect(seed.length).toBeGreaterThan(0);
    expect(
      PERMISSIONS.map(({ key, category, description, privileged }) => ({
        key,
        category,
        description,
        privileged,
      })),
    ).toEqual(seed);
  });
});

describe("reserved slugs", () => {
  it("match private.is_reserved_slug", () => {
    const array = /is_reserved_slug[\s\S]*?any \(array\[([\s\S]*?)\]\)/.exec(sql)?.[1];
    if (!array) throw new Error("is_reserved_slug not found");
    const fromSql = [...array.matchAll(/'([^']+)'/g)].map((match) => match[1]).sort();
    expect([...RESERVED_SLUGS].sort()).toEqual(fromSql);
  });
});

describe("audit action labels", () => {
  const literalActions = new Set(
    [...sql.matchAll(/'((?:organization|invitation|member|role|team|project|auth|account)\.[a-z_]+)'/g)].map(
      (match) => match[1]!,
    ),
  );

  it("label every organization audit action written by the database", () => {
    const written = [
      ...sql.matchAll(
        /private\.audit\([^;]*?'((?:organization|invitation|member|role|team|project)\.[a-z_]+)'/g,
      ),
    ].map((match) => match[1]!);
    const conditional = [...sql.matchAll(/then '(member\.[a-z_]+)' else '(member\.[a-z_]+)'/g)].flatMap(
      (match) => [match[1]!, match[2]!],
    );
    const unlabeled = [...new Set([...written, ...conditional])].filter(
      (action) => !(action in AUDIT_ACTION_LABELS),
    );
    expect(unlabeled).toEqual([]);
  });

  it("only label actions that exist", () => {
    const stale = Object.keys(AUDIT_ACTION_LABELS).filter((action) => !literalActions.has(action));
    expect(stale).toEqual([]);
  });

  it("describe personal security events written by the database", () => {
    const personal = [...literalActions].filter(
      (action) => action.startsWith("auth.") || action.startsWith("account."),
    );
    const undescribed = personal.filter((action) => describeSecurityEvent(action) === action);
    expect(undescribed).toEqual([]);
  });
});
