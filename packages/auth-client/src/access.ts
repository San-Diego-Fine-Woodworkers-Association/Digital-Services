/**
 * Role gates for features: "what should happen when this person uses a
 * button or page that needs a role?" Pure (no fetch, no env reads): safe in
 * middleware, server and client components.
 *
 * - Signed out → `sign_in`: send them to auth's login page.
 * - Signed in but missing the role, and a link would give it → `link`: send
 *   them to auth's `/link` page for that role.
 * - Signed in, and their membership is what's missing (lapsed, or a contact
 *   with no tier) → `inactive`: linking won't help; say so.
 *
 * Roles: `member` = the `member` claim (a member login with an active tier,
 * or a staff login linked to one). `staff` = the `staff` claim (an
 * @sdfwa.org Google login). Group checks (e.g. `digital-services`) are
 * separate: do them with `hasGroup` once `accessFor(…, "staff")` is ok.
 */

import { isMember, isStaff } from "./claims";
import { linkUrl, loginUrl, type LinkNeed } from "./link";
import type { Session } from "./types";

export type Role = LinkNeed;

export type Access =
  | { status: "ok" }
  | { status: "sign_in"; url: string }
  | { status: "link"; url: string }
  | { status: "inactive" };

export function accessFor(
  session: Pick<Session, "user"> | null | undefined,
  role: Role,
  options: { returnTo: string; authBaseUrl?: string },
): Access {
  const { returnTo, authBaseUrl } = options;
  if (!session?.user) {
    return { status: "sign_in", url: loginUrl(returnTo, { authBaseUrl, need: role }) };
  }
  const claims = session.user.claims ?? [];
  if (role === "staff") {
    if (isStaff(claims)) return { status: "ok" };
    return { status: "link", url: linkUrl(returnTo, { authBaseUrl, need: "staff" }) };
  }
  if (isMember(claims)) return { status: "ok" };
  // A staff login not yet linked can gain `member` by linking. Anyone else
  // here (a linked staff login or a member login) has a membership that
  // isn't active, which a link can't fix.
  if (isStaff(claims) && !session.user.linkedMemberId) {
    return { status: "link", url: linkUrl(returnTo, { authBaseUrl, need: "member" }) };
  }
  return { status: "inactive" };
}

/**
 * The member ID to act as for member features: a member login's own ID, or
 * a linked staff login's member while that membership is active. Null when
 * the session lacks the `member` role.
 */
export function memberIdFor(session: Pick<Session, "user"> | null | undefined): string | null {
  const user = session?.user;
  if (!user || !isMember(user.claims ?? [])) return null;
  return user.memberId ?? user.linkedMemberId ?? null;
}
