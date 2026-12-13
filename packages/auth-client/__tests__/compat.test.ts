import { describe, expect, test } from "bun:test";

import { normalizeClaims, normalizeCurrentUser } from "../src/compat";
import type { CurrentUser, StaffDetail } from "../src/types";
import { payloadToSessionUser } from "../src/verify";

const staffRow: StaffDetail = {
  userId: "u1",
  googleSub: "g1",
  email: "a@sdfwa.org",
  name: "A",
  groups: [],
};

function user(overrides: Partial<CurrentUser>): CurrentUser {
  return {
    id: "u1",
    email: "a@sdfwa.org",
    name: "A",
    firstName: "A",
    lastName: "",
    memberId: null,
    groups: [],
    claims: [],
    member: null,
    staff: null,
    linkedMemberId: null,
    linkedMember: null,
    ...overrides,
  };
}

describe("normalizeClaims", () => {
  test("adds staff when only the legacy volunteer claim is present", () => {
    expect(normalizeClaims(["volunteer"])).toEqual(["volunteer", "staff"]);
  });
  test("leaves new-style and dual claim sets alone", () => {
    expect(normalizeClaims(["staff"])).toEqual(["staff"]);
    expect(normalizeClaims(["staff", "volunteer"])).toEqual(["staff", "volunteer"]);
    expect(normalizeClaims(["member", "tier:gold"])).toEqual(["member", "tier:gold"]);
  });
  test("does not mutate its input", () => {
    const input = ["volunteer"];
    normalizeClaims(input);
    expect(input).toEqual(["volunteer"]);
  });
});

describe("normalizeCurrentUser", () => {
  test("fills staff from the legacy volunteer field (older auth app)", () => {
    const raw = { ...user({ claims: ["volunteer"] }), staff: undefined, volunteer: staffRow } as unknown as CurrentUser;
    const u = normalizeCurrentUser(raw);
    expect(u.staff).toEqual(staffRow);
    expect(u.claims).toContain("staff");
  });
  test("prefers staff when both are sent", () => {
    const other = { ...staffRow, userId: "u2" };
    const u = normalizeCurrentUser(user({ staff: staffRow, volunteer: other }));
    expect(u.staff).toEqual(staffRow);
  });
  test("members keep staff null", () => {
    const u = normalizeCurrentUser(user({ claims: ["member", "tier:gold"] }));
    expect(u.staff).toBeNull();
  });
});

describe("payloadToSessionUser", () => {
  test("normalizes legacy claims from an old JWT", () => {
    const s = payloadToSessionUser({ sub: "u1", claims: ["volunteer"] });
    expect(s.claims).toContain("staff");
  });
  test("carries linkedMemberId, defaulting to null for older tokens", () => {
    expect(payloadToSessionUser({ sub: "u1", linkedMemberId: "537906" }).linkedMemberId).toBe("537906");
    expect(payloadToSessionUser({ sub: "u1" }).linkedMemberId).toBeNull();
  });
});

describe("normalizeCurrentUser linking defaults", () => {
  test("older auth (no linking fields) yields nulls", () => {
    const raw = { ...user({}), linkedMemberId: undefined, linkedMember: undefined } as unknown as CurrentUser;
    const u = normalizeCurrentUser(raw);
    expect(u.linkedMemberId).toBeNull();
    expect(u.linkedMember).toBeNull();
  });
  test("linked staff keep member null; linked detail stays separate", () => {
    const detail = {
      memberId: "537906", email: "m@example.com", phone: null, firstName: "M",
      lastName: null, address: null, membership: null, memberSince: null, active: true,
    };
    const u = normalizeCurrentUser(user({ staff: staffRow, linkedMemberId: "537906", linkedMember: detail }));
    expect(u.member).toBeNull();
    expect(u.memberId).toBeNull();
    expect(u.linkedMember).toEqual(detail);
  });
});
