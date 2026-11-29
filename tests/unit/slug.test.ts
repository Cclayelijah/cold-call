import { describe, expect, it } from "vitest";

import { organizationSlugSchema, RESERVED_SLUGS, slugify, slugSchema } from "@/lib/slug";

describe("slugify", () => {
  it.each([
    ["Acme Sales, Inc.", "acme-sales-inc"],
    ["  Crème Brûlée  Calls ", "creme-brulee-calls"],
    ["---Outbound---", "outbound"],
    ["Q4 2026 / West", "q4-2026-west"],
    ["日本", ""],
  ])("%j becomes %j", (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });

  it("caps length at 48 without a trailing hyphen", () => {
    const slug = slugify(`${"a".repeat(47)} b`);
    expect(slug.length).toBeLessThanOrEqual(48);
    expect(slug.endsWith("-")).toBe(false);
  });
});

describe("slugSchema", () => {
  it.each(["acme", "acme-sales", "a1b", "x".repeat(48)])("accepts %s", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(true);
  });

  it.each(["ab", "-acme", "acme-", "Acme Sales", "acme_sales", "x".repeat(49)])("rejects %s", (slug) => {
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });

  it("normalizes case and whitespace", () => {
    expect(slugSchema.parse("  ACME ")).toBe("acme");
  });
});

describe("organizationSlugSchema", () => {
  it("rejects every reserved slug", () => {
    for (const slug of RESERVED_SLUGS) {
      if (slug.length < 3) continue;
      expect(organizationSlugSchema.safeParse(slug).success, slug).toBe(false);
    }
  });

  it("accepts ordinary slugs", () => {
    expect(organizationSlugSchema.safeParse("acme").success).toBe(true);
  });
});
