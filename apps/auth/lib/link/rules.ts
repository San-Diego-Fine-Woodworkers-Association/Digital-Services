/**
 * Staff ↔ member linking: pure rules (no DB, no Next APIs) so they can be
 * unit-tested and reasoned about in one place. The DB side lives in
 * `./service.ts`; the page and actions in `app/link/`.
 *
 * A link can be made from either side, and each proves both identities in
 * the same browser:
 * - Signed in as STAFF, missing the member role: enter the email and Member
 *   ID on your member record, checked like member sign-in, including its
 *   new-device step. On a browser that member has verified (a trusted
 *   device), it links at once. Otherwise a single-use `member_link` token is
 *   emailed to the member's address; opening it in this browser, still
 *   signed in as the same staff user, links (and trusts the browser for the
 *   member, as a sign-in confirmation would).
 * - Signed in as a MEMBER, missing the staff role: sign in with your
 *   @sdfwa.org Google account. A single-use `staff_link` token, held only in
 *   an httpOnly cookie in that browser, carries the member over the Google
 *   round trip. You end up in the staff session (never the other way round:
 *   a member login never gains staff claims or groups).
 *
 * Invariants:
 * - One staff login ↔ one member, both ways (also enforced by the
 *   `staff_member_link` PK + UNIQUE constraints).
 * - `member_link` and `staff_link` tokens are single-use, expire after
 *   LINK_TOKEN_TTL_MS, and are only redeemable by /link/confirm and
 *   /link/complete respectively (never by member sign-in). A `member_link`
 *   token only works for the staff user who asked for it.
 */

import { MAGIC_LINK_TTL_MS } from "@/lib/auth/magic-link";

/** How long a member has to finish the Google sign-in for "link my staff account". */
export const LINK_TOKEN_TTL_MS = MAGIC_LINK_TTL_MS;

/** Email + Member ID attempts a single staff user may make. */
export const LINK_RATE_PER_STAFF = { max: 5, windowMs: 60 * 60 * 1000 };

/** Attempts against a single Member ID, across all staff. */
export const LINK_RATE_PER_MEMBER_ID = { max: 5, windowMs: 60 * 60 * 1000 };

/** Cookie holding the raw `staff_link` token during the Google round trip. */
export const STAFF_LINK_COOKIE = "sdfwa_staff_link";

export type LinkMethod = "member_id" | "staff_signin" | "admin";

/** `linked_by` value for links the person made themselves. */
export const LINKED_BY_SELF = "self";

/** The role a consumer app sent someone here for. */
export type LinkNeed = "member" | "staff";

export function parseLinkNeed(value: unknown): LinkNeed | null {
  return value === "member" || value === "staff" ? value : null;
}

export type LinkTokenRow = {
  purpose: string;
  linkMemberId: string | null;
  expiresAt: Date;
  consumedAt: Date | null;
};

export type TokenCheck = "ok" | "invalid" | "expired" | "wrong_account";

/**
 * Whether an emailed `member_link` token may be redeemed by the staff user
 * now signed in. Called BEFORE it is consumed, so the wrong browser or an
 * email link scanner can't burn it.
 */
export function checkMemberLinkToken(
  row: (LinkTokenRow & { userId: string }) | null | undefined,
  sessionUserId: string,
  now: Date = new Date(),
): TokenCheck {
  if (!row || row.purpose !== "member_link" || !row.linkMemberId) {
    return "invalid";
  }
  if (row.consumedAt) return "invalid";
  if (now.getTime() >= row.expiresAt.getTime()) return "expired";
  if (row.userId !== sessionUserId) return "wrong_account";
  return "ok";
}

/** The emailed confirmation URL (absolute; `baseUrl` is auth's origin). */
export function buildLinkConfirmUrl(
  baseUrl: string,
  token: string,
  returnTo: string | null,
): string {
  const qs = new URLSearchParams({ token });
  if (returnTo) qs.set("returnTo", returnTo);
  return `${baseUrl.replace(/\/$/, "")}/link/confirm?${qs.toString()}`;
}

/**
 * Whether a looked-up `staff_link` token may be redeemed. Called BEFORE it is
 * consumed. Possession of the cookie is the binding: it was set in the
 * browser where the member was signed in.
 */
export function checkStaffLinkToken(
  row: LinkTokenRow | null | undefined,
  now: Date = new Date(),
): TokenCheck {
  if (!row || row.purpose !== "staff_link" || !row.linkMemberId) {
    return "invalid";
  }
  if (row.consumedAt) return "invalid";
  if (now.getTime() >= row.expiresAt.getTime()) return "expired";
  return "ok";
}

export type ExistingLink = { authUserId: string; memberId: string };

export type LinkDecision =
  | "create"
  | "already_linked"
  | "staff_already_linked"
  | "member_taken";

/**
 * Apply the one-to-one rule. `staffLink` is the staff user's current link (if
 * any), `memberLink` the member's current link (if any).
 */
export function decideLink(input: {
  staffUserId: string;
  memberId: string;
  staffLink: ExistingLink | null;
  memberLink: ExistingLink | null;
}): LinkDecision {
  const { staffUserId, memberId, staffLink, memberLink } = input;
  if (staffLink) {
    return staffLink.memberId === memberId ? "already_linked" : "staff_already_linked";
  }
  if (memberLink && memberLink.authUserId !== staffUserId) return "member_taken";
  return "create";
}

/**
 * Every outcome the /link page can be sent back with (`?result=`). Only known
 * codes are shown (no reflected text).
 */
export const LINK_RESULTS = {
  linked: {
    tone: "success",
    text: "Your staff and member accounts are linked. Your staff sign-in now works for member sign-ups too.",
  },
  already_linked: { tone: "success", text: "These accounts were already linked." },
  staff_already_linked: {
    tone: "error",
    text: "This staff account is already linked to a different member record. Ask Digital Services to change it.",
  },
  member_taken: {
    tone: "error",
    text: "That member record is already linked to a different staff account. Ask Digital Services if this is wrong.",
  },
  member_inactive: {
    tone: "error",
    text: "That membership isn't active in ProClass, so it can't be linked.",
  },
  no_match: {
    tone: "error",
    text: "No active member has that email and Member ID. Check both against your membership card or ProClass.",
  },
  rate_limited: { tone: "error", text: "Too many tries. Try again in an hour." },
  expired: {
    tone: "error",
    text: "That link or sign-in took longer than 15 minutes. Start again.",
  },
  invalid: { tone: "error", text: "Something went wrong linking your accounts. Start again." },
  wrong_account: {
    tone: "error",
    text: "Open the confirmation link in the browser where you asked to link, signed in with the same staff account.",
  },
  google_failed: {
    tone: "error",
    text: "Google sign-in didn't finish. Use your @sdfwa.org account.",
  },
} as const satisfies Record<string, { tone: "success" | "error"; text: string }>;

export type LinkResult = keyof typeof LINK_RESULTS;

export function isLinkResult(value: unknown): value is LinkResult {
  return typeof value === "string" && Object.hasOwn(LINK_RESULTS, value);
}

/** Lowercase + trim. Member emails are compared case-insensitively. */
export function normalizeEmail(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toLowerCase() : "";
}

/** Trimmed Member ID, or "" if it isn't a plausible one. */
export function normalizeMemberId(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const id = raw.trim();
  return /^[A-Za-z0-9-]{1,32}$/.test(id) ? id : "";
}

/** `/link` (optionally with need / returnTo / result), as a same-origin relative path. */
export function linkPagePath(params: {
  need?: LinkNeed | null;
  returnTo?: string | null;
  result?: LinkResult | null;
} = {}): string {
  const qs = new URLSearchParams();
  if (params.need) qs.set("need", params.need);
  if (params.result) qs.set("result", params.result);
  if (params.returnTo) qs.set("returnTo", params.returnTo);
  const q = qs.toString();
  return q ? `/link?${q}` : "/link";
}

/**
 * The `linkedMemberId` exposed on the session / JWT / `/api/session`. Only
 * staff (Google) sign-ins carry one; anything on a member's user row is
 * ignored, so the field can never be confused with a member login's
 * `memberId`. Sync and side-effect free (safe in session-build hooks).
 */
export function exposedLinkedMemberId(
  accountOrigin: string | null | undefined,
  linkedMemberId: string | null | undefined,
): string | null {
  return accountOrigin === "google" && linkedMemberId ? linkedMemberId : null;
}
