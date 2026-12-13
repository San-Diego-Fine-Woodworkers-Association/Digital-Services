import { describe, expect, test } from "bun:test";

import {
  LINK_RESULTS,
  LINK_TOKEN_TTL_MS,
  buildLinkConfirmUrl,
  checkLinkToken,
  decideLink,
  exposedLinkedMemberId,
  isLinkResult,
  isPlausibleEmail,
  linkPagePath,
  normalizeEmail,
  type LinkTokenRow,
} from "@/lib/link/rules";

const NOW = new Date("2026-12-12T12:00:00Z");
const row = (over: Partial<LinkTokenRow> = {}): LinkTokenRow => ({
  userId: "staff-1",
  purpose: "member_link",
  linkMemberId: "537906",
  expiresAt: new Date(NOW.getTime() + 60_000),
  consumedAt: null,
  ...over,
});

describe("checkLinkToken — binding, expiry, single use, purpose", () => {
  test("ok for the bound staff user before expiry", () => {
    expect(checkLinkToken(row(), "staff-1", NOW)).toBe("ok");
  });
  test("bound to the requesting staff user: anyone else is wrong_account", () => {
    expect(checkLinkToken(row(), "staff-2", NOW)).toBe("wrong_account");
    expect(checkLinkToken(row(), "member-user", NOW)).toBe("wrong_account");
  });
  test("expired at and after expiresAt", () => {
    expect(checkLinkToken(row({ expiresAt: NOW }), "staff-1", NOW)).toBe("expired");
    expect(checkLinkToken(row({ expiresAt: new Date(NOW.getTime() - 1) }), "staff-1", NOW)).toBe("expired");
  });
  test("a consumed token is invalid (single use), even for the right user", () => {
    expect(checkLinkToken(row({ consumedAt: NOW }), "staff-1", NOW)).toBe("invalid");
  });
  test("sign-in tokens can never be redeemed as link tokens", () => {
    expect(checkLinkToken(row({ purpose: "sign_in" }), "staff-1", NOW)).toBe("invalid");
    expect(checkLinkToken(row({ linkMemberId: null }), "staff-1", NOW)).toBe("invalid");
  });
  test("unknown token is invalid", () => {
    expect(checkLinkToken(null, "staff-1", NOW)).toBe("invalid");
    expect(checkLinkToken(undefined, "staff-1", NOW)).toBe("invalid");
  });
  test("expiry is checked before binding, consumption before both", () => {
    // Neither ordering leaks member state; this pins the documented order.
    expect(checkLinkToken(row({ expiresAt: NOW }), "staff-2", NOW)).toBe("expired");
    expect(checkLinkToken(row({ consumedAt: NOW, expiresAt: NOW }), "staff-2", NOW)).toBe("invalid");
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

describe("URLs and result codes", () => {
  test("linkPagePath", () => {
    expect(linkPagePath()).toBe("/link");
    expect(linkPagePath({ result: "linked", returnTo: "https://v.sdfwa.org/a?b=1" })).toBe(
      "/link?result=linked&returnTo=https%3A%2F%2Fv.sdfwa.org%2Fa%3Fb%3D1",
    );
  });
  test("buildLinkConfirmUrl", () => {
    expect(buildLinkConfirmUrl("https://auth.sdfwa.org/", "tok")).toBe(
      "https://auth.sdfwa.org/link/confirm?token=tok",
    );
    expect(buildLinkConfirmUrl("https://auth.sdfwa.org", "t+/=", "/whoami")).toBe(
      "https://auth.sdfwa.org/link/confirm?token=t%2B%2F%3D&returnTo=%2Fwhoami",
    );
  });
  test("isLinkResult only accepts known codes (no reflected text)", () => {
    expect(isLinkResult("linked")).toBe(true);
    expect(isLinkResult("toString")).toBe(false);
    expect(isLinkResult("<script>")).toBe(false);
    expect(isLinkResult(undefined)).toBe(false);
    expect(Object.keys(LINK_RESULTS)).not.toContain("not_a_member");
  });
  test("email normalization and shape", () => {
    expect(normalizeEmail("  Jo@Example.COM ")).toBe("jo@example.com");
    expect(normalizeEmail(null)).toBe("");
    expect(isPlausibleEmail("jo@example.com")).toBe(true);
    expect(isPlausibleEmail("jo@example")).toBe(false);
    expect(isPlausibleEmail("")).toBe(false);
    expect(isPlausibleEmail("a b@example.com")).toBe(false);
  });
});
