/**
 * Staff ↔ member linking: database operations. All writes to
 * `staff_member_link` and its `user.linked_member_id` mirror go through
 * `createLink` / `removeLink`, which keep the two in one transaction.
 *
 * Never writes `proclass_users` (ETL-owned).
 */

import { and, desc, eq, isNull, sql } from "drizzle-orm";

import {
  db,
  magicLinkTokensTable,
  proclassUsersTable,
  staffMemberLinkTable,
  staffTable,
  user as userTable,
} from "@/lib/db";
import { generateToken, hashToken } from "@/lib/auth/magic-link";

import {
  LINK_TOKEN_TTL_MS,
  LINKED_BY_SELF,
  MAX_MEMBERS_PER_EMAIL,
  checkLinkToken,
  decideLink,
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

/** Exact, case-insensitive email match. Several members can share an email. */
export async function findActiveMembersByEmail(
  email: string,
): Promise<MemberRow[]> {
  return db
    .select()
    .from(proclassUsersTable)
    .where(
      and(
        sql`lower(${proclassUsersTable.email}) = ${email.trim().toLowerCase()}`,
        eq(proclassUsersTable.active, true),
      ),
    )
    .orderBy(proclassUsersTable.memberId)
    .limit(MAX_MEMBERS_PER_EMAIL);
}

/**
 * Store a single-use `member_link` token bound to `staffUserId` for
 * `memberId`. Returns the raw token (only ever placed in the email).
 */
export async function issueLinkToken(input: {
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

    await tx
      .update(userTable)
      .set({ linkedMemberId: memberId })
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
      .set({ linkedMemberId: null })
      .where(eq(userTable.id, staffUserId));
    return deleted.length > 0;
  });
}

export type RedeemOutcome = LinkResult;

/**
 * Redeem a `member_link` token for the signed-in staff user `sessionUserId`.
 *
 * Order matters: the token is checked (purpose, consumed, expiry, binding to
 * this staff user) BEFORE it is consumed, consumption is an atomic
 * compare-and-set (single use under concurrent clicks), and only then is the
 * member's state revealed (inactive / taken).
 */
export async function redeemLinkToken(input: {
  token: string;
  sessionUserId: string;
  now?: Date;
}): Promise<RedeemOutcome> {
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

  const check = checkLinkToken(row, input.sessionUserId, now);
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
    staffUserId: input.sessionUserId,
    memberId,
    method: "magic_link",
    linkedBy: LINKED_BY_SELF,
  });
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
