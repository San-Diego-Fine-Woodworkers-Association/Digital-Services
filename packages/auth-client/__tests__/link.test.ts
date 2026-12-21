/* eslint-disable turbo/no-undeclared-env-vars -- the test points the SDK at a fake auth base URL */
import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

import { getLinkedMemberId, LinkRequiredError, linkUrl } from "../src/link";
import { requireLinkedMember } from "../src/server";

describe("getLinkedMemberId", () => {
  test("returns the linked member id for a linked staff session", () => {
    expect(
      getLinkedMemberId({
        user: {
          id: "u", email: "a@sdfwa.org", memberId: null, membership: null,
          groups: [], claims: ["staff"], linkedMemberId: "537906",
        },
      }),
    ).toBe("537906");
  });
  test("null when unlinked, missing, or signed out", () => {
    expect(getLinkedMemberId(null)).toBeNull();
    expect(getLinkedMemberId(undefined)).toBeNull();
    expect(
      getLinkedMemberId({
        user: {
          id: "u", email: "a@sdfwa.org", memberId: null, membership: null,
          groups: [], claims: ["staff"], linkedMemberId: null,
        },
      }),
    ).toBeNull();
  });
  test("never falls back to memberId (member logins are not links)", () => {
    expect(
      getLinkedMemberId({
        user: {
          id: "u", email: "m@example.com", memberId: "537906", membership: "Bronze",
          groups: [], claims: ["member", "tier:bronze"], linkedMemberId: null,
        },
      }),
    ).toBeNull();
  });
});

describe("linkUrl", () => {
  test("encodes returnTo and defaults to production auth", () => {
    expect(linkUrl("https://volunteer.sdfwa.org/shifts?a=1&b=2")).toBe(
      "https://auth.sdfwa.org/link?returnTo=https%3A%2F%2Fvolunteer.sdfwa.org%2Fshifts%3Fa%3D1%26b%3D2",
    );
  });
  test("honors authBaseUrl, tolerating a trailing slash", () => {
    expect(linkUrl("http://localhost:3000/x", { authBaseUrl: "http://localhost:3002/" })).toBe(
      "http://localhost:3002/link?returnTo=http%3A%2F%2Flocalhost%3A3000%2Fx",
    );
  });
});

describe("requireLinkedMember", () => {
  const realFetch = globalThis.fetch;
  const realBase = process.env.AUTH_BASE_URL;

  function sessionResponse(user: Record<string, unknown> | null) {
    globalThis.fetch = mock(async () =>
      new Response(JSON.stringify({ user, expiresAt: "2030-01-01T00:00:00Z" }), { status: 200 }),
    ) as unknown as typeof fetch;
  }
  const staffUser = (linkedMemberId: string | null, claims = ["staff", "volunteer"]) => ({
    id: "u", email: "a@sdfwa.org", memberId: null, membership: null,
    groups: [], claims, linkedMemberId,
  });

  beforeEach(() => {
    process.env.AUTH_BASE_URL = "http://auth.test";
  });
  afterEach(() => {
    globalThis.fetch = realFetch;
    if (realBase === undefined) delete process.env.AUTH_BASE_URL;
    else process.env.AUTH_BASE_URL = realBase;
  });

  test("returns the linked member id", async () => {
    sessionResponse(staffUser("537906"));
    expect(await requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" })).toBe("537906");
  });

  test("accepts a legacy-only volunteer claim during the transition", async () => {
    sessionResponse(staffUser("537906", ["volunteer"]));
    expect(await requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" })).toBe("537906");
  });

  test("redirects unlinked staff to auth /link with returnTo", async () => {
    sessionResponse(staffUser(null));
    const redirect = mock((url: string): never => {
      throw new Error(`REDIRECT ${url}`);
    });
    await expect(
      requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/sup", redirect }),
    ).rejects.toThrow("REDIRECT http://auth.test/link?need=member&returnTo=https%3A%2F%2Fapp.sdfwa.org%2Fsup");
    expect(redirect).toHaveBeenCalledTimes(1);
  });

  test("throws LinkRequiredError with the URL when no redirect is given", async () => {
    sessionResponse(staffUser(null));
    const err = await requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" }).catch((e) => e);
    expect(err).toBeInstanceOf(LinkRequiredError);
    expect((err as LinkRequiredError).url).toBe("http://auth.test/link?need=member&returnTo=https%3A%2F%2Fapp.sdfwa.org%2F");
  });

  test("older auth without linkedMemberId counts as unlinked", async () => {
    const u = staffUser(null) as Record<string, unknown>;
    delete u.linkedMemberId;
    sessionResponse(u);
    await expect(requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" })).rejects.toBeInstanceOf(LinkRequiredError);
  });

  test("Forbidden for member logins, Unauthorized when signed out", async () => {
    sessionResponse({
      id: "m", email: "m@example.com", memberId: "1", membership: "Gold",
      groups: [], claims: ["member", "tier:gold"], linkedMemberId: null,
    });
    await expect(requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" })).rejects.toThrow("Forbidden");
    sessionResponse(null);
    await expect(requireLinkedMember("c=1", { returnTo: "https://app.sdfwa.org/" })).rejects.toThrow("Unauthorized");
  });
});
