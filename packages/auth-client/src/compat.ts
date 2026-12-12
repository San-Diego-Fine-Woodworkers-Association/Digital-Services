/**
 * Transition shims for the `"volunteer"` → `"staff"` claim rename.
 *
 * The auth app and its consumer apps deploy separately, so for one release:
 * - the auth app emits BOTH `"staff"` and the deprecated `"volunteer"`, and
 *   sends `/api/user` detail under both `staff` and the deprecated `volunteer`;
 * - this SDK treats a legacy `"volunteer"` claim as `"staff"`, so an app on the
 *   new SDK still works against an auth app (or a JWT minted by one) that only
 *   knows the old name.
 *
 * TODO(staff-claim-rename): once every app is on this SDK and auth has shipped
 * the dual-emit release, stop emitting `"volunteer"` in the auth app, then
 * delete this file's aliasing (and `CurrentUser.volunteer`).
 *
 * Pure and synchronous: safe in Next.js middleware.
 */

import type { CurrentUser, SessionUser } from "./types";

/** The canonical claim for people signed in with an @sdfwa.org Google account. */
export const STAFF_CLAIM = "staff";

/** @deprecated Legacy name for {@link STAFF_CLAIM}. Do not gate on it. */
export const LEGACY_STAFF_CLAIM = "volunteer";

/**
 * Return `userClaims` with `"staff"` added when only the legacy `"volunteer"`
 * claim is present. One-directional on purpose: checking for `"volunteer"`
 * does not match a `"staff"` claim, so the legacy word can later be reused
 * without silently granting staff access.
 */
export function normalizeClaims(userClaims: readonly string[]): string[] {
  if (
    userClaims.includes(LEGACY_STAFF_CLAIM) &&
    !userClaims.includes(STAFF_CLAIM)
  ) {
    return [...userClaims, STAFF_CLAIM];
  }
  return [...userClaims];
}

/**
 * Normalize claims and default `linkedMemberId` to null (auth deployments that
 * predate staff↔member linking don't send it).
 */
export function normalizeSessionUser(raw: SessionUser): SessionUser {
  return {
    ...raw,
    groups: raw.groups ?? [],
    claims: normalizeClaims(raw.claims ?? []),
    linkedMemberId: raw.linkedMemberId ?? null,
  };
}

/**
 * Fill `staff` from the legacy `volunteer` field (older auth app), normalize
 * claims, and default the linking fields to null for older auth deployments.
 */
export function normalizeCurrentUser(raw: CurrentUser): CurrentUser {
  return {
    ...raw,
    claims: normalizeClaims(raw.claims ?? []),
    staff: raw.staff ?? raw.volunteer ?? null,
    linkedMemberId: raw.linkedMemberId ?? null,
    linkedMember: raw.linkedMember ?? null,
  };
}
