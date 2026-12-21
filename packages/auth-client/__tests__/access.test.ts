import { describe, expect, test } from "bun:test";

import { accessFor, memberIdFor } from "../src/access";
import { linkUrl, loginUrl } from "../src/link";
import type { SessionUser } from "../src/types";

const user = (over: Partial<SessionUser>) => ({
  user: {
    id: "u", email: "x@example.com", memberId: null, membership: null,
    groups: [], claims: [], linkedMemberId: null, ...over,
  } as SessionUser,
});
const opts = { returnTo: "https://diw.sdfwa.org/x", authBaseUrl: "https://auth.sdfwa.org" };

const memberLogin = user({ memberId: "537906", claims: ["member", "tier:gold"] });
const lapsedMember = user({ memberId: "537906", claims: [] });
const staffUnlinked = user({ email: "s@sdfwa.org", claims: ["staff"] });
const staffLinked = user({ email: "s@sdfwa.org", claims: ["staff", "member", "tier:gold"], linkedMemberId: "537906" });
const staffLinkedLapsed = user({ email: "s@sdfwa.org", claims: ["staff"], linkedMemberId: "537906" });

describe("accessFor", () => {
  test("signed out → sign in, for either role", () => {
    for (const role of ["member", "staff"] as const) {
      expect(accessFor(null, role, opts)).toEqual({ status: "sign_in", url: loginUrl(opts.returnTo, { ...opts, need: role }) });
      expect(accessFor(null, role, opts)).toMatchObject({ url: expect.stringContaining(`&need=${role}`) });
    }
  });
  test("member role", () => {
    expect(accessFor(memberLogin, "member", opts)).toEqual({ status: "ok" });
    expect(accessFor(staffLinked, "member", opts)).toEqual({ status: "ok" });
    expect(accessFor(staffUnlinked, "member", opts)).toEqual({
      status: "link",
      url: linkUrl(opts.returnTo, { ...opts, need: "member" }),
    });
    expect(accessFor(staffLinkedLapsed, "member", opts)).toEqual({ status: "inactive" });
    expect(accessFor(lapsedMember, "member", opts)).toEqual({ status: "inactive" });
  });
  test("staff role", () => {
    expect(accessFor(staffUnlinked, "staff", opts)).toEqual({ status: "ok" });
    expect(accessFor(staffLinked, "staff", opts)).toEqual({ status: "ok" });
    expect(accessFor(memberLogin, "staff", opts)).toEqual({
      status: "link",
      url: linkUrl(opts.returnTo, { ...opts, need: "staff" }),
    });
    expect(accessFor(lapsedMember, "staff", opts).status).toBe("link");
  });
});

describe("memberIdFor", () => {
  test("own ID for a member login, linked ID for linked staff, null without the role", () => {
    expect(memberIdFor(memberLogin)).toBe("537906");
    expect(memberIdFor(staffLinked)).toBe("537906");
    expect(memberIdFor(staffLinkedLapsed)).toBeNull();
    expect(memberIdFor(staffUnlinked)).toBeNull();
    expect(memberIdFor(lapsedMember)).toBeNull();
    expect(memberIdFor(null)).toBeNull();
  });
});

describe("URLs", () => {
  test("linkUrl carries need; loginUrl carries redirect", () => {
    expect(linkUrl("https://a.sdfwa.org/p?q=1", { need: "staff" })).toBe(
      "https://auth.sdfwa.org/link?need=staff&returnTo=https%3A%2F%2Fa.sdfwa.org%2Fp%3Fq%3D1",
    );
    expect(loginUrl("https://a.sdfwa.org/p", { authBaseUrl: "http://localhost:3002/" })).toBe(
      "http://localhost:3002/login?redirect=https%3A%2F%2Fa.sdfwa.org%2Fp",
    );
    expect(loginUrl("https://a.sdfwa.org/p", { need: "staff" })).toBe(
      "https://auth.sdfwa.org/login?redirect=https%3A%2F%2Fa.sdfwa.org%2Fp&need=staff",
    );
  });
});
