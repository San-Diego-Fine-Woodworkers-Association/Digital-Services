/**
 * Staff ↔ member linking against a real Postgres. Skipped unless
 * TEST_DATABASE_URL points at a THROWAWAY database (it runs migrations and
 * truncates the tables it touches), e.g.
 *
 *   TEST_DATABASE_URL=postgres://admin:admin@localhost:5432/auth_test bun test
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "bun:test";

// Test-only opt-in; deliberately not a turbo build env var.
// eslint-disable-next-line turbo/no-undeclared-env-vars
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)("staff ↔ member linking (Postgres)", async () => {
  if (!url) return;
  process.env.DATABASE_CONNECTION_STRING = url;

  const { migrate } = await import("drizzle-orm/node-postgres/migrator");
  const { eq, sql } = await import("drizzle-orm");
  const dbm = await import("@/lib/db");
  const svc = await import("@/lib/link/service");
  const { hashToken } = await import("@/lib/auth/magic-link");
  const { db, user, staffTable, proclassUsersTable, staffMemberLinkTable, magicLinkTokensTable } = dbm;

  const mirror = async (id: string) =>
    (await db.select({ v: user.linkedMemberId }).from(user).where(eq(user.id, id)))[0]?.v ?? null;

  beforeAll(async () => {
    await migrate(db, { migrationsFolder: "./drizzle" });
  });

  beforeEach(async () => {
    await db.execute(
      sql`TRUNCATE staff_member_link, magic_link_tokens, staff, proclass_users, "user" CASCADE`,
    );
    for (const id of ["s1", "s2"]) {
      await db.insert(user).values({ id, name: id, email: `${id}@sdfwa.org`, accountOrigin: "google" });
      await db.insert(staffTable).values({ userId: id, googleSub: `g-${id}`, email: `${id}@sdfwa.org` });
    }
    await db.insert(proclassUsersTable).values([
      { memberId: "m1", email: "m1@example.com", firstName: "Mem", lastName: "One" },
      { memberId: "m2", email: "m2@example.com" },
      { memberId: "gone", email: "gone@example.com", active: false },
    ]);
  });

  afterAll(async () => {
    await db.$client.end();
  });

  describe("uniqueness", () => {
    test("links and mirrors onto user.linked_member_id", async () => {
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "magic_link", linkedBy: "self" })).toBe("linked");
      expect(await mirror("s1")).toBe("m1");
    });

    test("one member per staff login, one staff login per member", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "magic_link", linkedBy: "self" });
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m2", method: "admin", linkedBy: "s2" })).toBe("staff_already_linked");
      expect(await svc.createLink({ staffUserId: "s2", memberId: "m1", method: "admin", linkedBy: "s1" })).toBe("member_taken");
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "magic_link", linkedBy: "self" })).toBe("already_linked");
      expect(await mirror("s2")).toBeNull();
    });

    test("the database itself rejects duplicates both ways", async () => {
      await db.insert(staffMemberLinkTable).values({ authUserId: "s1", memberId: "m1", method: "admin", linkedBy: "x" });
      const insert = async (v: typeof staffMemberLinkTable.$inferInsert) => {
        await db.insert(staffMemberLinkTable).values(v);
      };
      await expect(insert({ authUserId: "s2", memberId: "m1", method: "admin", linkedBy: "x" })).rejects.toThrow();
      await expect(insert({ authUserId: "s1", memberId: "m2", method: "admin", linkedBy: "x" })).rejects.toThrow();
      await expect(insert({ authUserId: "s2", memberId: "m2", method: "bogus", linkedBy: "x" })).rejects.toThrow();
    });

    test("concurrent claims on one member: exactly one wins", async () => {
      const results = await Promise.all([
        svc.createLink({ staffUserId: "s1", memberId: "m1", method: "magic_link", linkedBy: "self" }),
        svc.createLink({ staffUserId: "s2", memberId: "m1", method: "magic_link", linkedBy: "self" }),
      ]);
      expect(results.sort()).toEqual(["linked", "member_taken"]);
      const rows = await db.select().from(staffMemberLinkTable);
      expect(rows).toHaveLength(1);
    });

    test("unlink clears the row and the mirror; deleting the staff user cascades", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "magic_link", linkedBy: "self" });
      expect(await svc.removeLink("s1")).toBe(true);
      expect(await mirror("s1")).toBeNull();
      await svc.createLink({ staffUserId: "s2", memberId: "m2", method: "admin", linkedBy: "s1" });
      await db.delete(user).where(eq(user.id, "s2"));
      expect(await db.select().from(staffMemberLinkTable)).toHaveLength(0);
    });
  });

  describe("link tokens", () => {
    test("bound to the requesting staff user; a wrong-account click does not consume it", async () => {
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s2" })).toBe("wrong_account");
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("linked");
      expect(await mirror("s1")).toBe("m1");
      expect(await mirror("s2")).toBeNull();
    });

    test("single use", async () => {
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("linked");
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("invalid");
    });

    test("concurrent redemption of one token consumes it once", async () => {
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      const results = await Promise.all([
        svc.redeemLinkToken({ token, sessionUserId: "s1" }),
        svc.redeemLinkToken({ token, sessionUserId: "s1" }),
      ]);
      expect(results.sort()).toEqual(["invalid", "linked"]);
    });

    test("expires after 15 minutes", async () => {
      const issuedAt = new Date(Date.now() - 16 * 60 * 1000);
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d", now: issuedAt });
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("expired");
    });

    test("member already linked elsewhere is revealed only after the token proves ownership", async () => {
      await svc.createLink({ staffUserId: "s2", memberId: "m1", method: "admin", linkedBy: "x" });
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      expect(await svc.redeemLinkToken({ token: "not-the-token", sessionUserId: "s1" })).toBe("invalid");
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("member_taken");
    });

    test("inactive members can't be linked", async () => {
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "gone", deviceId: "d" });
      expect(await svc.redeemLinkToken({ token, sessionUserId: "s1" })).toBe("member_inactive");
    });

    test("a sign-in token can't be redeemed by the link flow", async () => {
      await db.insert(magicLinkTokensTable).values({
        purpose: "sign_in",
        userId: "s1",
        deviceId: "d",
        tokenHash: hashToken("signin-token"),
        pollTokenHash: hashToken("poll"),
        expiresAt: new Date(Date.now() + 60_000),
      });
      expect(await svc.redeemLinkToken({ token: "signin-token", sessionUserId: "s1" })).toBe("invalid");
    });

    test("link tokens are stored hashed with no poll token", async () => {
      const { token } = await svc.issueLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      const [row] = await db.select().from(magicLinkTokensTable);
      expect(row!.tokenHash).toBe(hashToken(token));
      expect(row!.tokenHash).not.toBe(token);
      expect(row!.pollTokenHash).toBeNull();
      expect(row!.purpose).toBe("member_link");
    });
  });

  describe("member lookup", () => {
    test("exact, case-insensitive email; active only", async () => {
      expect((await svc.findActiveMembersByEmail("M1@Example.com")).map((m) => m.memberId)).toEqual(["m1"]);
      expect(await svc.findActiveMembersByEmail("m1@example")).toEqual([]);
      expect(await svc.findActiveMembersByEmail("gone@example.com")).toEqual([]);
    });
  });
});
