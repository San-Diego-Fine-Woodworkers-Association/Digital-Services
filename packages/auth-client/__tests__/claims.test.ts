import { describe, expect, test } from "bun:test";

import {
  getTier,
  hasAllClaims,
  hasAnyClaim,
  hasAnyTier,
  hasClaim,
  isMember,
  isStaff,
} from "../src/claims";

const paying = ["member", "tier:gold"];
// Transition release: auth emits both; older auth / old JWTs emit only "volunteer".
const staff = ["staff", "volunteer"];
const legacyStaff = ["volunteer"];
const newStaff = ["staff"];
const contact: string[] = []; // signed in, no entitlement

describe("hasClaim", () => {
  test("exact membership", () => {
    expect(hasClaim(paying, "member")).toBe(true);
    expect(hasClaim(paying, "staff")).toBe(false);
    expect(hasClaim(contact, "member")).toBe(false);
  });
});

describe("hasAnyClaim", () => {
  test("any-of, default-closed on empty allowed", () => {
    expect(hasAnyClaim(paying, ["member", "staff"])).toBe(true);
    expect(hasAnyClaim(staff, ["member", "staff"])).toBe(true);
    expect(hasAnyClaim(contact, ["member", "staff"])).toBe(false);
    expect(hasAnyClaim(paying, [])).toBe(false);
  });
});

describe("hasAllClaims", () => {
  test("all-of, default-closed on empty required", () => {
    expect(hasAllClaims(paying, ["member", "tier:gold"])).toBe(true);
    expect(hasAllClaims(paying, ["member", "tier:silver"])).toBe(false);
    expect(hasAllClaims(paying, [])).toBe(false);
  });
});

describe("isMember / hasAnyTier", () => {
  test("isMember reflects the member claim", () => {
    expect(isMember(paying)).toBe(true);
    expect(isMember(staff)).toBe(false);
    expect(isMember(contact)).toBe(false);
  });

  test("hasAnyTier matches tier:<level> claims", () => {
    expect(hasAnyTier(paying, ["gold", "silver"])).toBe(true);
    expect(hasAnyTier(paying, ["silver", "bronze"])).toBe(false);
    expect(hasAnyTier(contact, ["gold"])).toBe(false);
  });
});

describe("getTier", () => {
  test("extracts the typed tier from claims", () => {
    expect(getTier(paying)).toBe("gold");
    expect(getTier(["member", "tier:lifetime"])).toBe("lifetime");
  });

  test("null when no tier claim", () => {
    expect(getTier(staff)).toBeNull();
    expect(getTier(contact)).toBeNull();
  });
});

describe("staff claim compatibility (volunteer → staff rename)", () => {
  test("isStaff accepts the new claim, the legacy claim, or both", () => {
    expect(isStaff(newStaff)).toBe(true);
    expect(isStaff(legacyStaff)).toBe(true);
    expect(isStaff(staff)).toBe(true);
  });

  test("isStaff is false for members and contacts", () => {
    expect(isStaff(paying)).toBe(false);
    expect(isStaff(contact)).toBe(false);
  });

  test("a legacy-only claim set satisfies staff checks in every predicate", () => {
    expect(hasClaim(legacyStaff, "staff")).toBe(true);
    expect(hasAnyClaim(legacyStaff, ["member", "staff"])).toBe(true);
    expect(hasAllClaims(legacyStaff, ["staff"])).toBe(true);
  });

  test("aliasing is one-directional: 'staff' does not satisfy 'volunteer'", () => {
    expect(hasClaim(newStaff, "volunteer")).toBe(false);
    expect(hasAnyClaim(newStaff, ["volunteer"])).toBe(false);
  });

  test("the legacy claim never implies member", () => {
    expect(isMember(legacyStaff)).toBe(false);
    expect(hasClaim(legacyStaff, "member")).toBe(false);
  });
});
