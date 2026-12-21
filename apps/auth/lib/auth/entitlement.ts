/**
 * Entitlement derivation — the single place that turns raw ProClass identity
 * facts into the normalized `tier` + `claims` we expose to consumer apps.
 *
 * Consumers must never re-derive entitlement from the raw `membership` string;
 * they read `tier` / `claims` off the session, JWT, or /api/session response.
 *
 * Identity vs. entitlement:
 * - The internal `user.accountOrigin` ("proclass" | "google") records how
 *   someone authenticated. It is NOT exposed publicly and does NOT mean "paying."
 * - The `member` claim is present only for users with an Active ProClass tier.
 *   A logged-in ProClass contact with no tier carries an empty claims array —
 *   that's the upsell state (known person, no entitlement).
 *
 * All functions are synchronous and side-effect free so they're safe inside
 * Better-Auth's session-build hooks (customSession, jwt.definePayload), which
 * must not await.
 */

/** Claim for people signed in with an @sdfwa.org Google account. */
export const STAFF_CLAIM = "staff";

/**
 * @deprecated Pre-rename name of {@link STAFF_CLAIM}. Emitted for one
 * transition release only.
 */
export const LEGACY_STAFF_CLAIM = "volunteer";

/** Colloquial membership tiers. Kept in sync with auth-client's `Tier`. */
export type Tier = "bronze" | "silver" | "gold" | "lifetime";

/**
 * Map a raw ProClass `MembershipType` string to a normalized tier. The raw
 * values bundle level + status + price (e.g. "Shop - Silver Grandfather",
 * "Shop - Gold $395"); we match on the level word only. Checked most- to
 * least-specific so a hypothetical "Gold Lifetime" resolves to lifetime.
 * Returns null when there's no membership or the value matches no known tier
 * (surfaced via the /api/memberships/tiers `unmapped` bucket so taxonomy drift
 * is visible).
 */
export function deriveTier(membership: string | null | undefined): Tier | null {
  if (!membership) return null;
  const m = membership.toLowerCase();
  if (m.includes("lifetime")) return "lifetime";
  if (m.includes("gold")) return "gold";
  if (m.includes("silver")) return "silver";
  if (m.includes("bronze")) return "bronze";
  return null;
}

export type Entitlement = { tier: Tier | null; claims: string[] };

/**
 * Compute the public `tier` + `claims` for a user.
 *
 * - `staff` — present iff they authenticated via @sdfwa.org Google
 *   (`accountOrigin === "google"`). "Staff" = has an @sdfwa.org account; it
 *   does not mean "a member who volunteers".
 * - `volunteer` — DEPRECATED alias of `staff`, emitted alongside it for one
 *   release so separately-deployed consumer apps (and the WordPress plugin)
 *   keep working while they move to `staff`.
 * - `member` + `tier:<level>` — present iff they hold an Active ProClass tier.
 *
 * `accountOrigin` is read here (identity) but never emitted; only its derived
 * claims are.
 */
export function deriveEntitlement(
  accountOrigin: string | null | undefined,
  membership: string | null | undefined,
): Entitlement {
  const tier = deriveTier(membership);
  const claims: string[] = [];
  if (accountOrigin === "google") {
    claims.push(STAFF_CLAIM);
    // TODO(staff-claim-rename): stop emitting the legacy claim once every
    // consumer reads `staff` (see the PR that introduced STAFF_CLAIM).
    claims.push(LEGACY_STAFF_CLAIM);
  }
  if (tier) claims.push("member", `tier:${tier}`);
  return { tier, claims };
}

/**
 * Entitlement for a user row as session/JWT hooks see it.
 *
 * A staff (Google) login takes its member claims from the member record it
 * is linked to: `linkedMembership` is that member's membership while they
 * are active, else null (lib/link/service.ts keeps it current). A member
 * (ProClass) login uses its own membership and NEVER gains staff claims or
 * groups from a link, since its sign-in is weaker than Google's.
 */
export function entitlementForUser(u: {
  accountOrigin?: string | null;
  membership?: string | null;
  linkedMembership?: string | null;
}): Entitlement {
  const membership =
    u.accountOrigin === "google" ? (u.linkedMembership ?? null) : u.membership;
  return deriveEntitlement(u.accountOrigin, membership);
}
