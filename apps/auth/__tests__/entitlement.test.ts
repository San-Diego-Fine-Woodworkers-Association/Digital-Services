import { describe, expect, test } from "bun:test";

import { deriveEntitlement, deriveTier, entitlementForUser } from "@/lib/auth/entitlement";

describe("deriveTier", () => {
  test("maps real ProClass strings to colloquial tiers", () => {
    expect(deriveTier("Bronze")).toBe("bronze");
    expect(deriveTier("Bronze - TEST ONLY")).toBe("bronze");
    expect(deriveTier("Shop - Silver Current")).toBe("silver");
    expect(deriveTier("Shop - Silver Grandfather")).toBe("silver");
    expect(deriveTier("Shop - Silver $250")).toBe("silver");
    expect(deriveTier("Shop - Gold Current")).toBe("gold");
    expect(deriveTier("Shop - Gold FOUNDER")).toBe("gold");
    expect(deriveTier("SDFWA Lifetime")).toBe("lifetime");
  });

  test("prefers lifetime over level words", () => {
    expect(deriveTier("Gold Lifetime")).toBe("lifetime");
  });

  test("is null for no membership or unknown values", () => {
    expect(deriveTier(null)).toBeNull();
    expect(deriveTier(undefined)).toBeNull();
    expect(deriveTier("")).toBeNull();
    expect(deriveTier("Some New Tier")).toBeNull();
  });
});

describe("deriveEntitlement", () => {
  test("paying proclass member: member + tier claims, origin not leaked", () => {
    const e = deriveEntitlement("proclass", "Shop - Gold Current");
    expect(e.tier).toBe("gold");
    expect(e.claims).toEqual(["member", "tier:gold"]);
  });

  test("ProClass contact with no tier: empty claims (upsell state)", () => {
    const e = deriveEntitlement("proclass", null);
    expect(e.tier).toBeNull();
    expect(e.claims).toEqual([]);
  });

  test("google staff: staff claim plus deprecated volunteer alias, no tier", () => {
    const e = deriveEntitlement("google", null);
    expect(e.tier).toBeNull();
    expect(e.claims).toEqual(["staff", "volunteer"]);
  });

  test("staff claim never implies member or a tier", () => {
    const e = deriveEntitlement("google", null);
    expect(e.claims).not.toContain("member");
    expect(e.claims.some((c) => c.startsWith("tier:"))).toBe(false);
  });

  test("unknown active membership yields no member claim", () => {
    const e = deriveEntitlement("proclass", "Some New Tier");
    expect(e.claims).toEqual([]);
  });

  test("only 'google' origin grants the staff claim (fail-closed)", () => {
    expect(deriveEntitlement("volunteer", null).claims).toEqual([]);
    expect(deriveEntitlement("staff", null).claims).toEqual([]);
    expect(deriveEntitlement("proclass", null).claims).not.toContain("staff");
    expect(deriveEntitlement(null, null).claims).toEqual([]);
  });
});

describe("entitlementForUser — links grant member claims to staff only", () => {
  test("a linked staff login gets the linked member's tier", () => {
    const e = entitlementForUser({ accountOrigin: "google", membership: null, linkedMembership: "Shop - Gold $395" });
    expect(e.claims).toContain("staff");
    expect(e.claims).toContain("member");
    expect(e.claims).toContain("tier:gold");
  });
  test("an unlinked or lapsed staff login gets no member claims", () => {
    expect(entitlementForUser({ accountOrigin: "google", linkedMembership: null }).claims).not.toContain("member");
  });
  test("staff ignore any membership on their own row", () => {
    expect(entitlementForUser({ accountOrigin: "google", membership: "Shop - Gold", linkedMembership: null }).claims).not.toContain("member");
  });
  test("a member login uses its own membership and never gains staff", () => {
    const e = entitlementForUser({ accountOrigin: "proclass", membership: "Shop - Silver", linkedMembership: "Shop - Gold" });
    expect(e.claims).toContain("tier:silver");
    expect(e.claims).not.toContain("staff");
  });
});
