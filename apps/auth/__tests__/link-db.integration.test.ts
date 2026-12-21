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
  const membershipMirror = async (id: string) =>
    (await db.select({ v: user.linkedMembership }).from(user).where(eq(user.id, id)))[0]?.v ?? null;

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
    await db.insert(user).values({ id: "u-m1", name: "Mem One", email: "m1@example.com", accountOrigin: "proclass", memberId: "m1" });
    await db.insert(proclassUsersTable).values([
      { memberId: "m1", email: "m1@example.com", firstName: "Mem", lastName: "One", membership: "Shop - Gold $395" },
      { memberId: "m2", email: "m2@example.com" },
      { memberId: "gone", email: "gone@example.com", active: false },
    ]);
  });

  afterAll(async () => {
    await db.$client.end();
  });

  describe("uniqueness", () => {
    test("links and mirrors onto user.linked_member_id", async () => {
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" })).toBe("linked");
      expect(await mirror("s1")).toBe("m1");
    });

    test("one member per staff login, one staff login per member", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" });
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m2", method: "admin", linkedBy: "s2" })).toBe("staff_already_linked");
      expect(await svc.createLink({ staffUserId: "s2", memberId: "m1", method: "admin", linkedBy: "s1" })).toBe("member_taken");
      expect(await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" })).toBe("already_linked");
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
        svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" }),
        svc.createLink({ staffUserId: "s2", memberId: "m1", method: "member_id", linkedBy: "self" }),
      ]);
      expect(results.sort()).toEqual(["linked", "member_taken"]);
      const rows = await db.select().from(staffMemberLinkTable);
      expect(rows).toHaveLength(1);
    });

    test("unlink clears the row and the mirror; deleting the staff user cascades", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" });
      expect(await svc.removeLink("s1")).toBe(true);
      expect(await mirror("s1")).toBeNull();
      await svc.createLink({ staffUserId: "s2", memberId: "m2", method: "admin", linkedBy: "s1" });
      await db.delete(user).where(eq(user.id, "s2"));
      expect(await db.select().from(staffMemberLinkTable)).toHaveLength(0);
    });
  });

  describe("membership mirror", () => {
    test("linking copies the active member's membership; unlinking clears it", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" });
      expect(await membershipMirror("s1")).toBe("Shop - Gold $395");
      await svc.removeLink("s1");
      expect(await membershipMirror("s1")).toBeNull();
    });

    test("refresh follows lapses and soft-deletes", async () => {
      await svc.createLink({ staffUserId: "s1", memberId: "m1", method: "member_id", linkedBy: "self" });
      await db.update(proclassUsersTable).set({ membership: null }).where(eq(proclassUsersTable.memberId, "m1"));
      expect(await svc.refreshLinkedMembership({ staffUserId: "s1", linkedMemberId: "m1", current: "Shop - Gold $395" })).toEqual({ changed: true, membership: null });
      expect(await membershipMirror("s1")).toBeNull();
      await db.update(proclassUsersTable).set({ membership: "Shop - Silver" }).where(eq(proclassUsersTable.memberId, "m1"));
      await svc.refreshLinkedMembership({ staffUserId: "s1", linkedMemberId: "m1", current: null });
      expect(await membershipMirror("s1")).toBe("Shop - Silver");
      await db.update(proclassUsersTable).set({ active: false }).where(eq(proclassUsersTable.memberId, "m1"));
      await svc.refreshLinkedMembership({ staffUserId: "s1", linkedMemberId: "m1", current: "Shop - Silver" });
      expect(await membershipMirror("s1")).toBeNull();
      expect(await svc.refreshLinkedMembership({ staffUserId: "s1", linkedMemberId: "m1", current: null })).toEqual({ changed: false, membership: null });
    });
  });

  describe("staff → member: email + Member ID", () => {
    const trust = async (deviceId: string, daysAgo = 1) => {
      await db.insert(dbm.trustedDevicesTable).values({
        userId: "u-m1",
        deviceId,
        issuedAt: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
      });
    };
    const creds = (over: Partial<{ staffUserId: string; email: string; memberId: string; deviceId: string }> = {}) =>
      svc.linkByMemberCredentials({ staffUserId: "s1", email: "m1@example.com", memberId: "m1", deviceId: "dev-trusted", ...over });

    test("both must match one active member; email is case-insensitive", async () => {
      await trust("dev-trusted");
      expect(await creds({ email: "m2@example.com" })).toEqual({ kind: "result", result: "no_match" });
      expect(await creds({ email: "gone@example.com", memberId: "gone" })).toEqual({ kind: "result", result: "no_match" });
      expect(await creds({ email: "M1@Example.com" })).toEqual({ kind: "result", result: "linked" });
      expect(await mirror("s1")).toBe("m1");
      const [row] = await db.select().from(staffMemberLinkTable);
      expect(row!.method).toBe("member_id");
    });

    test("a browser the member hasn't verified (or verified too long ago) needs the email", async () => {
      const out = await creds({ deviceId: "dev-new" });
      expect(out.kind).toBe("confirm_by_email");
      await trust("dev-old", 91);
      expect((await creds({ deviceId: "dev-old" })).kind).toBe("confirm_by_email");
      expect(await mirror("s1")).toBeNull();
    });

    test("already-linked cases are reported before any email", async () => {
      await trust("dev-trusted");
      await creds();
      expect(await creds({ staffUserId: "s2", deviceId: "dev-new" })).toEqual({ kind: "result", result: "member_taken" });
      expect(await creds({ deviceId: "dev-new" })).toEqual({ kind: "result", result: "already_linked" });
    });

    test("emailed token: only the asking staff user, once; links and trusts that browser", async () => {
      const { token } = await svc.issueMemberLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "dev-new" });
      expect(await svc.redeemMemberLinkToken({ token, sessionUserId: "s2" })).toBe("wrong_account");
      expect(await svc.redeemMemberLinkToken({ token, sessionUserId: "s1" })).toBe("linked");
      expect(await svc.redeemMemberLinkToken({ token, sessionUserId: "s1" })).toBe("invalid");
      expect(await mirror("s1")).toBe("m1");
      expect(await svc.isDeviceTrustedForMember("m1", "dev-new")).toBe(true);
    });

    test("emailed token expires, and a lapsed member can't be linked", async () => {
      const old = await svc.issueMemberLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d", now: new Date(Date.now() - 16 * 60 * 1000) });
      expect(await svc.redeemMemberLinkToken({ token: old.token, sessionUserId: "s1" })).toBe("expired");
      const { token } = await svc.issueMemberLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      await db.update(proclassUsersTable).set({ active: false }).where(eq(proclassUsersTable.memberId, "m1"));
      expect(await svc.redeemMemberLinkToken({ token, sessionUserId: "s1" })).toBe("member_inactive");
    });

    test("a member_link token can't be used as a staff_link token, or the reverse", async () => {
      const m = await svc.issueMemberLinkToken({ staffUserId: "s1", memberId: "m1", deviceId: "d" });
      expect(await svc.completeStaffLink({ token: m.token, staffUserId: "s1" })).toBe("invalid");
      const st = await svc.startStaffLink({ memberUserId: "u-m1", memberId: "m1", deviceId: "d" });
      expect(await svc.redeemMemberLinkToken({ token: st.token, sessionUserId: "s1" })).toBe("invalid");
    });
  });

  describe("member → staff: Google sign-in with a staff_link token", () => {
    const start = (now?: Date) => svc.startStaffLink({ memberUserId: "u-m1", memberId: "m1", deviceId: "d", now });

    test("links the staff user who completes it", async () => {
      const { token } = await start();
      expect(await svc.completeStaffLink({ token, staffUserId: "s1" })).toBe("linked");
      expect(await mirror("s1")).toBe("m1");
      const [row] = await db.select().from(staffMemberLinkTable);
      expect(row!.method).toBe("staff_signin");
    });

    test("single use, even under concurrent requests", async () => {
      const { token } = await start();
      const results = await Promise.all([
        svc.completeStaffLink({ token, staffUserId: "s1" }),
        svc.completeStaffLink({ token, staffUserId: "s1" }),
      ]);
      expect(results.sort()).toEqual(["invalid", "linked"]);
      expect(await svc.completeStaffLink({ token, staffUserId: "s1" })).toBe("invalid");
    });

    test("expires after 15 minutes", async () => {
      const { token } = await start(new Date(Date.now() - 16 * 60 * 1000));
      expect(await svc.completeStaffLink({ token, staffUserId: "s1" })).toBe("expired");
    });

    test("unknown tokens and sign-in tokens are invalid", async () => {
      await db.insert(magicLinkTokensTable).values({
        purpose: "sign_in",
        userId: "s1",
        deviceId: "d",
        tokenHash: hashToken("signin-token"),
        pollTokenHash: hashToken("poll"),
        expiresAt: new Date(Date.now() + 60_000),
      });
      expect(await svc.completeStaffLink({ token: "signin-token", staffUserId: "s1" })).toBe("invalid");
      expect(await svc.completeStaffLink({ token: "nope", staffUserId: "s1" })).toBe("invalid");
    });

    test("a member who lapsed meanwhile can't be linked", async () => {
      const { token } = await start();
      await db.update(proclassUsersTable).set({ active: false }).where(eq(proclassUsersTable.memberId, "m1"));
      expect(await svc.completeStaffLink({ token, staffUserId: "s1" })).toBe("member_inactive");
    });

    test("respects one-to-one", async () => {
      await svc.createLink({ staffUserId: "s2", memberId: "m1", method: "admin", linkedBy: "x" });
      const { token } = await start();
      expect(await svc.completeStaffLink({ token, staffUserId: "s1" })).toBe("member_taken");
    });

    test("tokens are stored hashed, with no poll token", async () => {
      const { token } = await start();
      const [row] = await db.select().from(magicLinkTokensTable);
      expect(row!.tokenHash).toBe(hashToken(token));
      expect(row!.pollTokenHash).toBeNull();
      expect(row!.purpose).toBe("staff_link");
      expect(row!.userId).toBe("u-m1");
    });
  });

  describe("member lookup", () => {
    test("email + Member ID: exact ID, case-insensitive email, active only", async () => {
      expect((await svc.findActiveMemberByEmailAndId("M1@Example.com", "m1"))?.memberId).toBe("m1");
      expect(await svc.findActiveMemberByEmailAndId("m1@example.com", "m2")).toBeNull();
      expect(await svc.findActiveMemberByEmailAndId("gone@example.com", "gone")).toBeNull();
    });
  });
});
