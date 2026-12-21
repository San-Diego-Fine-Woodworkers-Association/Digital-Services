/**
 * Staff ↔ member linking: database operations. All writes to
 * `staff_member_link` and its `user.linked_member_id` / `linked_membership`
 * mirrors go through `createLink` / `removeLink`, which keep them in one
 * transaction (and `refreshLinkedMembership`, which only updates the
 * membership mirror).
 *
 * Never writes `proclass_users` (ETL-owned).
 */

import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";

import {
  db,
  magicLinkTokensTable,
  proclassUsersTable,
  staffMemberLinkTable,
  staffTable,
  trustedDevicesTable,
  user as userTable,
} from "@/lib/db";
import { generateToken, hashToken, TRUSTED_DEVICE_TTL_MS } from "@/lib/auth/magic-link";

import {
  LINK_TOKEN_TTL_MS,
  LINKED_BY_SELF,
  checkMemberLinkToken,
  checkStaffLinkToken,
  decideLink,
  normalizeEmail,
  type LinkMethod,
  type LinkResult,
} from "./rules";

export type StaffMemberLink = typeof staffMemberLinkTable.$inferSelect;
export type MemberRow = typeof proclassUsersTable.$inferSelect;

export async function getLinkForStaff(
  staffUserId: string,
): Promise<StaffMemberLink | null> {
  const [row] = await db
    .select()
    .from(staffMemberLinkTable)
    .where(eq(staffMemberLinkTable.authUserId, staffUserId));
  return row ?? null;
}

export async function findActiveMemberById(
  memberId: string,
): Promise<MemberRow | null> {
  const [row] = await db
    .select()
    .from(proclassUsersTable)
    .where(
      and(
        eq(proclassUsersTable.memberId, memberId),
        eq(proclassUsersTable.active, true),
      ),
    );
  return row ?? null;
}

/**
 * The active member with this Member ID AND this email (case-insensitive),
 * or null. Same check as member sign-in's email + Member ID.
 */
export async function findActiveMemberByEmailAndId(
  email: string,
  memberId: string,
): Promise<MemberRow | null> {
  const [row] = await db
    .select()
    .from(proclassUsersTable)
    .where(
      and(
        eq(proclassUsersTable.memberId, memberId),
        eq(proclassUsersTable.active, true),
        sql`lower(${proclassUsersTable.email}) = ${normalizeEmail(email)}`,
      ),
    );
  return row ?? null;
}

export type CreateLinkOutcome = Extract<
  LinkResult,
  "linked" | "already_linked" | "staff_already_linked" | "member_taken"
>;

/**
 * Create the link if the one-to-one rule allows it. Race-safe: the insert is
 * `ON CONFLICT DO NOTHING` against both unique constraints, and a lost race
 * is re-decided from the committed winner.
 */
export async function createLink(input: {
  staffUserId: string;
  memberId: string;
  method: LinkMethod;
  linkedBy: string;
}): Promise<CreateLinkOutcome> {
  const { staffUserId, memberId, method, linkedBy } = input;
  return db.transaction(async (tx) => {
    const read = async () => {
      const [staffLink] = await tx
        .select()
        .from(staffMemberLinkTable)
        .where(eq(staffMemberLinkTable.authUserId, staffUserId));
      const [memberLink] = await tx
        .select()
        .from(staffMemberLinkTable)
        .where(eq(staffMemberLinkTable.memberId, memberId));
      return decideLink({
        staffUserId,
        memberId,
        staffLink: staffLink ?? null,
        memberLink: memberLink ?? null,
      });
    };

    const decision = await read();
    if (decision !== "create") return decision;

    const inserted = await tx
      .insert(staffMemberLinkTable)
      .values({ authUserId: staffUserId, memberId, method, linkedBy })
      .onConflictDoNothing()
      .returning({ memberId: staffMemberLinkTable.memberId });
    if (inserted.length === 0) {
      const after = await read();
      // "create" can't recur here (a conflict means a row exists), but stay
      // fail-closed if it somehow does.
      return after === "create" ? "member_taken" : after;
    }

    const [member] = await tx
      .select({ membership: proclassUsersTable.membership, active: proclassUsersTable.active })
      .from(proclassUsersTable)
      .where(eq(proclassUsersTable.memberId, memberId));
    await tx
      .update(userTable)
      .set({
        linkedMemberId: memberId,
        linkedMembership: member?.active ? (member.membership ?? null) : null,
      })
      .where(eq(userTable.id, staffUserId));
    return "linked";
  });
}

/** Remove a staff user's link (admin unlink). Returns false if none existed. */
export async function removeLink(staffUserId: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const deleted = await tx
      .delete(staffMemberLinkTable)
      .where(eq(staffMemberLinkTable.authUserId, staffUserId))
      .returning({ authUserId: staffMemberLinkTable.authUserId });
    await tx
      .update(userTable)
      .set({ linkedMemberId: null, linkedMembership: null })
      .where(eq(userTable.id, staffUserId));
    return deleted.length > 0;
  });
}

/**
 * Whether this browser is one the member has verified, by the same rule as
 * member sign-in: a trusted_devices row for the member's own login, issued
 * within TRUSTED_DEVICE_TTL_MS. False if they've never signed in as a member.
 */
export async function isDeviceTrustedForMember(
  memberId: string,
  deviceId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const [row] = await db
    .select({ userId: trustedDevicesTable.userId })
    .from(trustedDevicesTable)
    .innerJoin(userTable, eq(userTable.id, trustedDevicesTable.userId))
    .where(
      and(
        eq(userTable.memberId, memberId),
        eq(userTable.accountOrigin, "proclass"),
        eq(trustedDevicesTable.deviceId, deviceId),
        gt(trustedDevicesTable.issuedAt, new Date(now.getTime() - TRUSTED_DEVICE_TTL_MS)),
      ),
    );
  return !!row;
}

export type MemberCredentialsOutcome =
  | { kind: "result"; result: LinkResult }
  | { kind: "confirm_by_email"; member: MemberRow };

/**
 * Staff → member: a signed-in staff user enters a member record's email +
 * Member ID. Links at once on a browser that member has verified; otherwise
 * the caller emails a confirmation (`issueMemberLinkToken`). Callers
 * rate-limit first.
 */
export async function linkByMemberCredentials(input: {
  staffUserId: string;
  email: string;
  memberId: string;
  deviceId: string;
}): Promise<MemberCredentialsOutcome> {
  const member = await findActiveMemberByEmailAndId(input.email, input.memberId);
  if (!member) return { kind: "result", result: "no_match" };

  // Already linked either way? Say so before sending anything.
  const decision = decideLink({
    staffUserId: input.staffUserId,
    memberId: member.memberId,
    staffLink: await getLinkForStaff(input.staffUserId),
    memberLink: await getLinkForMember(member.memberId),
  });
  if (decision !== "create") return { kind: "result", result: decision };

  if (!(await isDeviceTrustedForMember(member.memberId, input.deviceId))) {
    return { kind: "confirm_by_email", member };
  }
  return {
    kind: "result",
    result: await createLink({
      staffUserId: input.staffUserId,
      memberId: member.memberId,
      method: "member_id",
      linkedBy: LINKED_BY_SELF,
    }),
  };
}

/** Staff → member on an unverified browser: the emailed, single-use token. */
export async function issueMemberLinkToken(input: {
  staffUserId: string;
  memberId: string;
  deviceId: string;
  now?: Date;
}): Promise<{ token: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + LINK_TOKEN_TTL_MS);
  await db.insert(magicLinkTokensTable).values({
    purpose: "member_link",
    userId: input.staffUserId,
    linkMemberId: input.memberId,
    deviceId: input.deviceId,
    tokenHash: hashToken(token),
    pollTokenHash: null,
    expiresAt,
  });
  return { token, expiresAt };
}

/**
 * Redeem an emailed `member_link` token for the staff user signed in now.
 * Checks before consuming (wrong account or browser leaves it usable),
 * consumes it once, re-checks the member is active, links, and trusts the
 * browser it was requested from for the member's own login (if they have
 * one), just as confirming a sign-in email would.
 */
export async function redeemMemberLinkToken(input: {
  token: string;
  sessionUserId: string;
  now?: Date;
}): Promise<LinkResult | "wrong_account"> {
  const now = input.now ?? new Date();
  const [row] = await db
    .select()
    .from(magicLinkTokensTable)
    .where(
      and(
        eq(magicLinkTokensTable.tokenHash, hashToken(input.token)),
        eq(magicLinkTokensTable.purpose, "member_link"),
      ),
    );

  const check = checkMemberLinkToken(row, input.sessionUserId, now);
  if (check !== "ok") return check;

  const consumed = await db
    .update(magicLinkTokensTable)
    .set({ consumedAt: now })
    .where(
      and(
        eq(magicLinkTokensTable.id, row!.id),
        isNull(magicLinkTokensTable.consumedAt),
      ),
    )
    .returning({ id: magicLinkTokensTable.id });
  if (consumed.length === 0) return "invalid";

  const memberId = row!.linkMemberId!;
  if (!(await findActiveMemberById(memberId))) return "member_inactive";

  const result = await createLink({
    staffUserId: input.sessionUserId,
    memberId,
    method: "member_id",
    linkedBy: LINKED_BY_SELF,
  });
  if (result === "linked") {
    const [memberUser] = await db
      .select({ id: userTable.id })
      .from(userTable)
      .where(and(eq(userTable.memberId, memberId), eq(userTable.accountOrigin, "proclass")));
    if (memberUser) {
      await db
        .insert(trustedDevicesTable)
        .values({ userId: memberUser.id, deviceId: row!.deviceId, issuedAt: now, lastSeenAt: now })
        .onConflictDoUpdate({
          target: [trustedDevicesTable.userId, trustedDevicesTable.deviceId],
          set: { issuedAt: now, lastSeenAt: now },
        });
    }
  }
  return result;
}

/**
 * Member → staff, step 1: a signed-in member asks to link a staff account.
 * Stores a single-use `staff_link` token for their member ID and returns the
 * raw token, which the caller puts ONLY in an httpOnly cookie.
 */
export async function startStaffLink(input: {
  memberUserId: string;
  memberId: string;
  deviceId: string;
  now?: Date;
}): Promise<{ token: string; expiresAt: Date }> {
  const now = input.now ?? new Date();
  const token = generateToken();
  const expiresAt = new Date(now.getTime() + LINK_TOKEN_TTL_MS);
  await db.insert(magicLinkTokensTable).values({
    purpose: "staff_link",
    userId: input.memberUserId,
    linkMemberId: input.memberId,
    deviceId: input.deviceId,
    tokenHash: hashToken(token),
    pollTokenHash: null,
    expiresAt,
  });
  return { token, expiresAt };
}

/**
 * Member → staff, step 2: back from Google, now signed in as `staffUserId`.
 * Checks the token (purpose, consumed, expiry) BEFORE consuming it,
 * consumes it with an atomic compare-and-set (single use under concurrent
 * requests), then re-checks the member is active and links.
 */
export async function completeStaffLink(input: {
  token: string;
  staffUserId: string;
  now?: Date;
}): Promise<LinkResult> {
  const now = input.now ?? new Date();
  const [row] = await db
    .select()
    .from(magicLinkTokensTable)
    .where(
      and(
        eq(magicLinkTokensTable.tokenHash, hashToken(input.token)),
        eq(magicLinkTokensTable.purpose, "staff_link"),
      ),
    );

  const check = checkStaffLinkToken(row, now);
  if (check !== "ok") return check;

  const consumed = await db
    .update(magicLinkTokensTable)
    .set({ consumedAt: now })
    .where(
      and(
        eq(magicLinkTokensTable.id, row!.id),
        isNull(magicLinkTokensTable.consumedAt),
      ),
    )
    .returning({ id: magicLinkTokensTable.id });
  if (consumed.length === 0) return "invalid";

  const memberId = row!.linkMemberId!;
  const member = await findActiveMemberById(memberId);
  if (!member) return "member_inactive";

  return createLink({
    staffUserId: input.staffUserId,
    memberId,
    method: "staff_signin",
    linkedBy: LINKED_BY_SELF,
  });
}

/**
 * Keep a linked staff user's `linked_membership` mirror in step with the
 * member record (membership changes, lapses, soft-deletes). Returns the
 * current value and whether it changed. Cheap: one indexed read, a write
 * only on change.
 */
export async function refreshLinkedMembership(input: {
  staffUserId: string;
  linkedMemberId: string;
  current: string | null;
}): Promise<{ changed: boolean; membership: string | null }> {
  const member = await findActiveMemberById(input.linkedMemberId);
  const next = member?.membership ?? null;
  if (next === input.current) return { changed: false, membership: next };
  await db
    .update(userTable)
    .set({ linkedMembership: next })
    .where(eq(userTable.id, input.staffUserId));
  return { changed: true, membership: next };
}

export type LinkListing = {
  authUserId: string;
  staffEmail: string;
  staffName: string;
  memberId: string;
  memberName: string | null;
  memberActive: boolean | null;
  method: string;
  linkedBy: string;
  linkedByEmail: string | null;
  linkedAt: Date;
};

/** Every link, newest first, with display names (admin screen only). */
export async function listLinks(): Promise<LinkListing[]> {
  const rows = await db
    .select({
      link: staffMemberLinkTable,
      staffEmail: userTable.email,
      staffName: userTable.name,
      memberFirst: proclassUsersTable.firstName,
      memberLast: proclassUsersTable.lastName,
      memberActive: proclassUsersTable.active,
    })
    .from(staffMemberLinkTable)
    .innerJoin(userTable, eq(userTable.id, staffMemberLinkTable.authUserId))
    .leftJoin(
      proclassUsersTable,
      eq(proclassUsersTable.memberId, staffMemberLinkTable.memberId),
    )
    .orderBy(desc(staffMemberLinkTable.linkedAt));

  const adminIds = [
    ...new Set(
      rows.map((r) => r.link.linkedBy).filter((id) => id !== LINKED_BY_SELF),
    ),
  ];
  const adminEmails = new Map<string, string>();
  for (const id of adminIds) {
    const [a] = await db
      .select({ email: userTable.email })
      .from(userTable)
      .where(eq(userTable.id, id));
    if (a) adminEmails.set(id, a.email);
  }

  return rows.map((r) => ({
    authUserId: r.link.authUserId,
    staffEmail: r.staffEmail,
    staffName: r.staffName,
    memberId: r.link.memberId,
    memberName: memberDisplayName(r.memberFirst, r.memberLast),
    memberActive: r.memberActive,
    method: r.link.method,
    linkedBy: r.link.linkedBy,
    linkedByEmail: adminEmails.get(r.link.linkedBy) ?? null,
    linkedAt: r.link.linkedAt,
  }));
}

/** Staff users (rows in `staff`) with no link yet, for the admin picker. */
export async function listUnlinkedStaff(): Promise<
  { userId: string; email: string; name: string | null }[]
> {
  return db
    .select({
      userId: staffTable.userId,
      email: staffTable.email,
      name: staffTable.name,
    })
    .from(staffTable)
    .leftJoin(
      staffMemberLinkTable,
      eq(staffMemberLinkTable.authUserId, staffTable.userId),
    )
    .where(isNull(staffMemberLinkTable.authUserId))
    .orderBy(staffTable.email);
}

export async function isStaffUser(userId: string): Promise<boolean> {
  const [row] = await db
    .select({ userId: staffTable.userId })
    .from(staffTable)
    .where(eq(staffTable.userId, userId));
  return Boolean(row);
}

/** Which staff user (if any) a member is linked to. */
export async function getLinkForMember(
  memberId: string,
): Promise<StaffMemberLink | null> {
  const [row] = await db
    .select()
    .from(staffMemberLinkTable)
    .where(eq(staffMemberLinkTable.memberId, memberId));
  return row ?? null;
}

export function memberDisplayName(
  first: string | null | undefined,
  last: string | null | undefined,
): string | null {
  const name = [first, last].filter(Boolean).join(" ").trim();
  return name || null;
}

/** A staff user's sign-in email (shown to the member they're linked to). */
export async function getStaffEmail(userId: string): Promise<string | null> {
  const [row] = await db
    .select({ email: userTable.email })
    .from(userTable)
    .where(eq(userTable.id, userId));
  return row?.email ?? null;
}
