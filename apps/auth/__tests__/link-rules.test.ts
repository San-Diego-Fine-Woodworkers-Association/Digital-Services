import { describe, expect, test } from "bun:test";

import {
  LINK_RESULTS,
  LINK_TOKEN_TTL_MS,
  buildLinkConfirmUrl,
  checkMemberLinkToken,
  checkStaffLinkToken,
  decideLink,
  exposedLinkedMemberId,
  isLinkResult,
  linkPagePath,
  normalizeEmail,
  normalizeMemberId,
  parseLinkNeed,
  type LinkTokenRow,
} from "@/lib/link/rules";

const NOW = new Date("2026-12-12T12:00:00Z");
const row = (over: Partial<LinkTokenRow> = {}): LinkTokenRow => ({
  purpose: "staff_link",
  linkMemberId: "537906",
  expiresAt: new Date(NOW.getTime() + 60_000),
  consumedAt: null,
  ...over,
});

describe("checkStaffLinkToken — expiry, single use, purpose", () => {
  test("ok before expiry", () => {
    expect(checkStaffLinkToken(row(), NOW)).toBe("ok");
  });
  test("expired at and after expiresAt", () => {
    expect(checkStaffLinkToken(row({ expiresAt: NOW }), NOW)).toBe("expired");
    expect(checkStaffLinkToken(row({ expiresAt: new Date(NOW.getTime() - 1) }), NOW)).toBe("expired");
  });
  test("consumed tokens are invalid", () => {
    expect(checkStaffLinkToken(row({ consumedAt: NOW }), NOW)).toBe("invalid");
  });
  test("other purposes, and tokens without a member, are invalid", () => {
    expect(checkStaffLinkToken(row({ purpose: "sign_in" }), NOW)).toBe("invalid");
    expect(checkStaffLinkToken(row({ purpose: "member_link" }), NOW)).toBe("invalid");
    expect(checkStaffLinkToken(row({ linkMemberId: null }), NOW)).toBe("invalid");
  });
  test("missing rows are invalid", () => {
    expect(checkStaffLinkToken(null, NOW)).toBe("invalid");
    expect(checkStaffLinkToken(undefined, NOW)).toBe("invalid");
  });
  test("tokens are short-lived (15 minutes)", () => {
    expect(LINK_TOKEN_TTL_MS).toBe(15 * 60 * 1000);
  });
});

describe("decideLink — one staff login ↔ one member, both ways", () => {
  const base = { staffUserId: "s1", memberId: "m1" };
  test("create when neither side is linked", () => {
    expect(decideLink({ ...base, staffLink: null, memberLink: null })).toBe("create");
  });
  test("idempotent when this exact link exists", () => {
    const l = { authUserId: "s1", memberId: "m1" };
    expect(decideLink({ ...base, staffLink: l, memberLink: l })).toBe("already_linked");
  });
  test("a staff login can't take a second member", () => {
    expect(
      decideLink({ ...base, staffLink: { authUserId: "s1", memberId: "m2" }, memberLink: null }),
    ).toBe("staff_already_linked");
  });
  test("a member can't be claimed by a second staff login", () => {
    expect(
      decideLink({ ...base, staffLink: null, memberLink: { authUserId: "s2", memberId: "m1" } }),
    ).toBe("member_taken");
  });
  test("staff-side conflict wins when both sides conflict", () => {
    expect(
      decideLink({
        ...base,
        staffLink: { authUserId: "s1", memberId: "m2" },
        memberLink: { authUserId: "s2", memberId: "m1" },
      }),
    ).toBe("staff_already_linked");
  });
});

describe("exposedLinkedMemberId", () => {
  test("only staff (google) sessions expose a linked member", () => {
    expect(exposedLinkedMemberId("google", "537906")).toBe("537906");
    expect(exposedLinkedMemberId("google", null)).toBeNull();
    expect(exposedLinkedMemberId("proclass", "537906")).toBeNull();
    expect(exposedLinkedMemberId(null, "537906")).toBeNull();
  });
});

describe("checkMemberLinkToken — bound to the asking staff user", () => {
  const m = (over: Partial<LinkTokenRow & { userId: string }> = {}) => ({ ...row({ purpose: "member_link" }), userId: "staff-1", ...over });
  test("ok for the staff user who asked", () => {
    expect(checkMemberLinkToken(m(), "staff-1", NOW)).toBe("ok");
  });
  test("another account can't redeem it (and it isn't consumed)", () => {
    expect(checkMemberLinkToken(m(), "staff-2", NOW)).toBe("wrong_account");
  });
  test("expiry, single use and purpose", () => {
    expect(checkMemberLinkToken(m({ expiresAt: NOW }), "staff-1", NOW)).toBe("expired");
    expect(checkMemberLinkToken(m({ consumedAt: NOW }), "staff-1", NOW)).toBe("invalid");
    expect(checkMemberLinkToken(m({ purpose: "staff_link" }), "staff-1", NOW)).toBe("invalid");
    expect(checkMemberLinkToken(null, "staff-1", NOW)).toBe("invalid");
  });
  test("confirm URL", () => {
    expect(buildLinkConfirmUrl("https://auth.sdfwa.org/", "tok", "https://diw.sdfwa.org/x")).toBe(
      "https://auth.sdfwa.org/link/confirm?token=tok&returnTo=https%3A%2F%2Fdiw.sdfwa.org%2Fx",
    );
  });
});

describe("URLs, inputs and result codes", () => {
  test("linkPagePath", () => {
    expect(linkPagePath()).toBe("/link");
    expect(linkPagePath({ result: "linked", returnTo: "https://v.sdfwa.org/a?b=1" })).toBe(
      "/link?result=linked&returnTo=https%3A%2F%2Fv.sdfwa.org%2Fa%3Fb%3D1",
    );
    expect(linkPagePath({ need: "staff", returnTo: "/whoami" })).toBe(
      "/link?need=staff&returnTo=%2Fwhoami",
    );
  });
  test("parseLinkNeed only accepts the two roles", () => {
    expect(parseLinkNeed("member")).toBe("member");
    expect(parseLinkNeed("staff")).toBe("staff");
    expect(parseLinkNeed("admin")).toBeNull();
    expect(parseLinkNeed(undefined)).toBeNull();
  });
  test("isLinkResult only accepts known codes (no reflected text)", () => {
    expect(isLinkResult("linked")).toBe(true);
    expect(isLinkResult("no_match")).toBe(true);
    expect(isLinkResult("toString")).toBe(false);
    expect(isLinkResult("<script>")).toBe(false);
    expect(isLinkResult(undefined)).toBe(false);
  });
  test("email and Member ID normalization", () => {
    expect(normalizeEmail("  Jo@Example.COM ")).toBe("jo@example.com");
    expect(normalizeEmail(null)).toBe("");
    expect(normalizeMemberId(" 537906 ")).toBe("537906");
    expect(normalizeMemberId("53 79")).toBe("");
    expect(normalizeMemberId("x".repeat(33))).toBe("");
    expect(normalizeMemberId(null)).toBe("");
  });
});
