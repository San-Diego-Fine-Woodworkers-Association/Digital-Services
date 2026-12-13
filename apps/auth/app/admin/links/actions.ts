"use server";

import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/auth/staff-session";
import { db, proclassUsersTable } from "@/lib/db";
import { log } from "@/lib/observability";
import {
  createLink,
  getLinkForMember,
  isStaffUser,
  memberDisplayName,
  removeLink,
} from "@/lib/link/service";
import { LINK_RESULTS } from "@/lib/link/rules";

export type MemberCandidate = {
  memberId: string;
  name: string | null;
  membership: string | null;
  linkedToStaffUserId: string | null;
};

export type LookupState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "found"; staffUserId: string; candidates: MemberCandidate[] };

export type LinkActionState =
  | { status: "idle" }
  | { status: "done" | "error"; message: string };

const MAX_CANDIDATES = 5;

/**
 * Admin lookup: EXACT member ID or EXACT (case-insensitive) email only, active
 * members only. No fuzzy / name search, by design.
 */
export async function adminLookupMemberAction(
  _prev: LookupState,
  formData: FormData,
): Promise<LookupState> {
  await requireAdmin();
  const staffUserId = formData.get("staffUserId")?.toString() ?? "";
  const query = formData.get("member")?.toString().trim() ?? "";
  if (!staffUserId || !(await isStaffUser(staffUserId))) {
    return { status: "error", message: "Pick a staff account." };
  }
  if (!query) {
    return { status: "error", message: "Enter a member ID or email." };
  }

  const where = query.includes("@")
    ? sql`lower(${proclassUsersTable.email}) = ${query.toLowerCase()}`
    : eq(proclassUsersTable.memberId, query);
  const rows = await db
    .select({
      memberId: proclassUsersTable.memberId,
      firstName: proclassUsersTable.firstName,
      lastName: proclassUsersTable.lastName,
      membership: proclassUsersTable.membership,
    })
    .from(proclassUsersTable)
    .where(and(where, eq(proclassUsersTable.active, true)))
    .orderBy(proclassUsersTable.memberId)
    .limit(MAX_CANDIDATES);

  if (rows.length === 0) {
    return { status: "error", message: "No active member has that exact member ID or email." };
  }

  const candidates: MemberCandidate[] = [];
  for (const r of rows) {
    const existing = await getLinkForMember(r.memberId);
    candidates.push({
      memberId: r.memberId,
      name: memberDisplayName(r.firstName, r.lastName),
      membership: r.membership,
      linkedToStaffUserId: existing?.authUserId ?? null,
    });
  }
  return { status: "found", staffUserId, candidates };
}

/** Manually link (method = admin, linked_by = the admin's user id). */
export async function adminLinkAction(
  _prev: LinkActionState,
  formData: FormData,
): Promise<LinkActionState> {
  const admin = await requireAdmin();
  const staffUserId = formData.get("staffUserId")?.toString() ?? "";
  const memberId = formData.get("memberId")?.toString() ?? "";
  if (!staffUserId || !memberId || !(await isStaffUser(staffUserId))) {
    return { status: "error", message: "Missing staff account or member." };
  }
  const [member] = await db
    .select({ active: proclassUsersTable.active })
    .from(proclassUsersTable)
    .where(eq(proclassUsersTable.memberId, memberId));
  if (!member?.active) {
    return { status: "error", message: LINK_RESULTS.member_inactive.text };
  }

  const outcome = await createLink({
    staffUserId,
    memberId,
    method: "admin",
    linkedBy: admin.userId,
  });
  log("info", "member_link_admin_link", {
    adminUserId: admin.userId,
    staffUserId,
    memberId,
    outcome,
  });
  revalidatePath("/admin/links");
  const messages = {
    linked: "Linked.",
    already_linked: "That staff account was already linked to this member.",
    staff_already_linked: "That staff account is already linked to another member. Unlink it first.",
    member_taken: "That member is already linked to another staff account. Unlink it first.",
  } as const;
  return {
    status: outcome === "linked" || outcome === "already_linked" ? "done" : "error",
    message: messages[outcome],
  };
}

export async function adminUnlinkAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const staffUserId = formData.get("staffUserId")?.toString() ?? "";
  if (!staffUserId) return;
  const removed = await removeLink(staffUserId);
  log("info", "member_link_admin_unlink", {
    adminUserId: admin.userId,
    staffUserId,
    removed,
  });
  revalidatePath("/admin/links");
}
