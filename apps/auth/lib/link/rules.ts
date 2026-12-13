/**
 * Staff ↔ member linking: pure rules (no DB, no Next APIs) so they can be
 * unit-tested and reasoned about in one place. The DB side lives in
 * `./service.ts`; the request flow in `app/link/actions.ts`.
 *
 * Invariants:
 * - One staff login ↔ one member, both ways (also enforced by the
 *   `staff_member_link` PK + UNIQUE constraints).
 * - A link token is bound to the staff user who requested it, is single-use,
 *   expires after LINK_TOKEN_TTL_MS, and is only redeemable by the
 *   `member_link` flow (never by member sign-in, and vice versa).
 * - Nothing the requester sees before the token is redeemed depends on
 *   whether the email belongs to a member.
 */

import { MAGIC_LINK_TTL_MS } from "@/lib/auth/magic-link";

/** Link tokens share the member magic-link lifetime (the email says 15 minutes). */
export const LINK_TOKEN_TTL_MS = MAGIC_LINK_TTL_MS;

/** Link requests a single staff user may make (this limit IS shown to them). */
export const LINK_RATE_PER_STAFF = { max: 5, windowMs: 60 * 60 * 1000 };

/**
 * Link emails a single address may receive across all staff (silent: hitting
 * it never changes the response, so it can't be used to probe membership).
 */
export const LINK_RATE_PER_EMAIL = { max: 3, windowMs: 60 * 60 * 1000 };

/** Cap on members sharing one email (households) that get a link each. */
export const MAX_MEMBERS_PER_EMAIL = 5;

export type LinkMethod = "magic_link" | "admin";

/** `linked_by` value for links the staff user made themselves. */
export const LINKED_BY_SELF = "self";

export type LinkTokenRow = {
  userId: string;
  purpose: string;
  linkMemberId: string | null;
  expiresAt: Date;
  consumedAt: Date | null;
};

export type TokenCheck = "ok" | "invalid" | "expired" | "wrong_account";

/**
 * Decide whether a looked-up token may be redeemed by `sessionUserId`.
 * Called BEFORE the token is consumed, so a wrong-account or expired click
 * leaves the token unconsumed (and an email link-scanner without the staff
 * session can't burn it).
 */
export function checkLinkToken(
  row: LinkTokenRow | null | undefined,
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
 * Every outcome the /link page can be sent back with (`?result=`). These are
 * only shown after a token has proven the clicker owns the member mailbox, or
 * describe the staff user's own state, so none of them enumerate members.
 */
export const LINK_RESULTS = {
  linked: { tone: "success", text: "Your member record is now linked to this staff account." },
  already_linked: { tone: "success", text: "This member record was already linked to your staff account." },
  staff_already_linked: {
    tone: "error",
    text: "Your staff account is already linked to a different member record. Ask Digital Services to change it.",
  },
  member_taken: {
    tone: "error",
    text: "That member record is already linked to a different staff account. Ask Digital Services if this is wrong.",
  },
  member_inactive: {
    tone: "error",
    text: "That member record isn't active in ProClass, so it can't be linked.",
  },
  expired: { tone: "error", text: "That link has expired. Request a new one below." },
  invalid: { tone: "error", text: "That link is invalid or has already been used. Request a new one below." },
  wrong_account: {
    tone: "error",
    text: "Open the link while signed in with the SDFWA staff account that requested it. The link has not been used.",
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

/** Cheap shape check; deliverability is ProClass's problem. */
export function isPlausibleEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/** `/link` (optionally with returnTo / result), as a same-origin relative path. */
export function linkPagePath(params: {
  returnTo?: string | null;
  result?: LinkResult | null;
} = {}): string {
  const qs = new URLSearchParams();
  if (params.result) qs.set("result", params.result);
  if (params.returnTo) qs.set("returnTo", params.returnTo);
  const q = qs.toString();
  return q ? `/link?${q}` : "/link";
}

/** The URL that goes in the link email. `returnTo` must already be validated. */
export function buildLinkConfirmUrl(
  baseUrl: string,
  token: string,
  returnTo?: string | null,
): string {
  const qs = new URLSearchParams({ token });
  if (returnTo) qs.set("returnTo", returnTo);
  return `${baseUrl.replace(/\/$/, "")}/link/confirm?${qs.toString()}`;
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
