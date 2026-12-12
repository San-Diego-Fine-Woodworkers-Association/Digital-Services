import { beforeEach, describe, expect, test } from "bun:test";

import { resetLimit } from "@/lib/auth/rate-limit";
import { requestMemberLink, type LinkRequestDeps } from "@/lib/link/request";

// The request flow must answer identically whether or not the email belongs
// to a member. Fake the DB/email layer so we can observe what happens after
// the response.
const members = new Map<string, { memberId: string; email: string; firstName: string | null }[]>();
const issued: { staffUserId: string; memberId: string }[] = [];
const sent: { to: string; url: string; purpose?: string; staffEmail?: string | null }[] = [];


let deferred: (() => Promise<void>)[] = [];
const deps = {
  findActiveMembersByEmail: async (email: string) => members.get(email) ?? [],
  issueLinkToken: async (i: { staffUserId: string; memberId: string }) => {
    issued.push({ staffUserId: i.staffUserId, memberId: i.memberId });
    return { token: `tok-${i.memberId}`, expiresAt: new Date() };
  },
  sendMagicLink: async (a: (typeof sent)[number]) => {
    sent.push(a);
  },
  defer: (t: () => Promise<void>) => {
    deferred.push(t);
  },
} as unknown as LinkRequestDeps;
const runDeferred = async () => {
  for (const t of deferred) await t();
  deferred = [];
};

function req(over: Partial<Parameters<typeof requestMemberLink>[0]> = {}) {
  return requestMemberLink({
    staffUserId: "staff-1",
    staffEmail: "sup@sdfwa.org",
    alreadyLinked: false,
    rawEmail: "member@example.com",
    deviceId: "dev",
    returnTo: "https://volunteer.sdfwa.org/",
    baseUrl: "https://auth.sdfwa.org",
    ...over,
  }, deps);
}

beforeEach(() => {
  members.clear();
  issued.length = 0;
  sent.length = 0;
  deferred = [];
  for (const k of ["staff-1", "staff-2"]) resetLimit(`link:staff:${k}`);
  for (const e of ["member@example.com", "nobody@example.com", "shared@example.com"]) {
    resetLimit(`link:email:${e}`);
  }
});

describe("requestMemberLink — anti-enumeration", () => {
  test("same response for a member email and a non-member email, decided before any lookup", async () => {
    members.set("member@example.com", [{ memberId: "537906", email: "member@example.com", firstName: "M" }]);
    const a = await req({ rawEmail: "member@example.com" });
    const b = await req({ rawEmail: "nobody@example.com" });
    expect(a).toBe("sent");
    expect(b).toBe("sent");
    // Nothing touched member data before the response was returned.
    expect(issued).toHaveLength(0);
    expect(sent).toHaveLength(0);

    await runDeferred();
    expect(issued).toEqual([{ staffUserId: "staff-1", memberId: "537906" }]);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("member@example.com");
    expect(sent[0]!.purpose).toBe("member_link");
    expect(sent[0]!.staffEmail).toBe("sup@sdfwa.org");
    expect(sent[0]!.url).toBe(
      "https://auth.sdfwa.org/link/confirm?token=tok-537906&returnTo=https%3A%2F%2Fvolunteer.sdfwa.org%2F",
    );
  });

  test("tokens are bound to the requesting staff user", async () => {
    members.set("member@example.com", [{ memberId: "1", email: "member@example.com", firstName: null }]);
    await req({ staffUserId: "staff-2" });
    await runDeferred();
    expect(issued[0]!.staffUserId).toBe("staff-2");
  });

  test("members sharing an email each get their own link", async () => {
    members.set("shared@example.com", [
      { memberId: "1", email: "shared@example.com", firstName: "A" },
      { memberId: "2", email: "shared@example.com", firstName: "B" },
    ]);
    expect(await req({ rawEmail: "Shared@Example.com " })).toBe("sent");
    await runDeferred();
    expect(issued.map((i) => i.memberId)).toEqual(["1", "2"]);
  });

  test("the per-email limit is silent: response stays 'sent'", async () => {
    members.set("member@example.com", [{ memberId: "1", email: "member@example.com", firstName: null }]);
    for (let i = 0; i < 3; i++) {
      expect(await req({ staffUserId: i % 2 ? "staff-1" : "staff-2" })).toBe("sent");
    }
    resetLimit("link:staff:staff-1");
    expect(await req()).toBe("sent");
    await runDeferred();
    expect(sent).toHaveLength(3);
  });
});

describe("requestMemberLink — visible checks", () => {
  test("rate-limits per staff user (5 per hour)", async () => {
    for (let i = 0; i < 5; i++) expect(await req({ rawEmail: "nobody@example.com" })).toBe("sent");
    expect(await req({ rawEmail: "nobody@example.com" })).toBe("rate_limited");
    // Another staff user is unaffected.
    expect(await req({ staffUserId: "staff-2", rawEmail: "nobody@example.com" })).toBe("sent");
  });

  test("rejects a malformed email without scheduling anything", async () => {
    expect(await req({ rawEmail: "not-an-email" })).toBe("invalid_email");
    expect(await req({ rawEmail: null })).toBe("invalid_email");
    expect(deferred).toHaveLength(0);
  });

  test("already-linked staff can't request more links", async () => {
    expect(await req({ alreadyLinked: true })).toBe("already_linked");
    expect(deferred).toHaveLength(0);
  });
});
