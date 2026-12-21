import { headers } from "next/headers";

import { auth } from "@/lib/auth";
import { enforceActiveOrRevoke } from "@/lib/auth/enforce-active";

/**
 * Workspace group allowed into auth's own admin screens (e.g. /admin/links).
 * Same canonical digital-services admin group diw's admin pages use; see
 * docs/workspace-groups.md.
 */
export const ADMIN_GROUP = "digital-services";

export type StaffSession = {
  userId: string;
  email: string;
  name: string;
  groups: string[];
  linkedMemberId: string | null;
  /** Linked to an active member, so the session carries the `member` claim. */
  isMember: boolean;
};

export type MemberSession = {
  userId: string;
  email: string;
  memberId: string;
  /** Holds an Active ProClass tier (the `member` claim). */
  isMember: boolean;
};

export type SessionState =
  | { kind: "signed_out" }
  | { kind: "member"; member: MemberSession }
  | { kind: "staff"; staff: StaffSession };

/**
 * The current session, classified. Runs `enforceActiveOrRevoke` so groups
 * are fresh (≤10 min) and removed Workspace users are signed out before any
 * staff-only action. Use from server actions and route handlers; it may
 * write (group re-sync, session revocation).
 */
export async function getSessionState(
  requestHeaders?: Headers,
): Promise<SessionState> {
  const raw = await auth.api.getSession({
    headers: requestHeaders ?? (await headers()),
  });
  const session = await enforceActiveOrRevoke(raw);
  if (!session?.user) return { kind: "signed_out" };
  const u = session.user as typeof session.user & {
    accountOrigin?: string | null;
    memberId?: string | null;
  };
  const s = session as typeof session & {
    groups?: string[];
    claims?: string[];
    linkedMemberId?: string | null;
  };
  if (u.accountOrigin !== "google") {
    return {
      kind: "member",
      member: {
        userId: u.id,
        email: u.email,
        memberId: u.memberId ?? "",
        isMember: (s.claims ?? []).includes("member"),
      },
    };
  }
  return {
    kind: "staff",
    staff: {
      userId: u.id,
      email: u.email,
      name: u.name,
      groups: s.groups ?? [],
      linkedMemberId: s.linkedMemberId ?? null,
      isMember: (s.claims ?? []).includes("member"),
    },
  };
}

export function isAdmin(staff: StaffSession): boolean {
  return staff.groups.includes(ADMIN_GROUP);
}

/** Throws unless the caller is staff in ADMIN_GROUP. For server actions. */
export async function requireAdmin(): Promise<StaffSession> {
  const state = await getSessionState();
  if (state.kind === "signed_out") throw new Error("Unauthorized");
  if (state.kind !== "staff" || !isAdmin(state.staff)) {
    throw new Error("Forbidden");
  }
  return state.staff;
}
