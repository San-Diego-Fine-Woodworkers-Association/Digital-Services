/** Colloquial membership tiers. Kept in sync with the auth app's `Tier`. */
export type Tier = "bronze" | "silver" | "gold" | "lifetime";

/**
 * The public session user. Identity (how someone signed in) is intentionally
 * not exposed — authorize on `claims` / `tier`, not on account origin.
 *
 * `claims` is the canonical entitlement set:
 * - `"staff"` — signed in via an @sdfwa.org Google Workspace account. "Staff"
 *   is SDFWA's word for people with an @sdfwa.org account (unpaid — it's a
 *   nonprofit); it is NOT "a member who volunteers".
 * - `"volunteer"` — **deprecated** legacy alias of `"staff"`, still emitted for
 *   one release so separately-deployed apps keep working. Never check for it;
 *   use `isStaff(claims)` / `hasClaim(claims, "staff")`, which accept either.
 * - `"member"` + `"tier:<level>"` — holds an Active ProClass tier.
 * - `[]` — signed in, but no entitlement (a ProClass contact with no tier;
 *   the upsell state).
 *
 * `groups` carries fine-grained Workspace groups for staff (e.g.
 * `"digital-services"`) and is `[]` for everyone else.
 *
 * There is no scalar `tier` field — it lives in `claims` as `"tier:<level>"`.
 * Use `getTier(claims)` for the typed value, or `hasAnyTier` to gate.
 *
 * `linkedMemberId` is set only for staff who have linked their staff login to
 * their member record (via auth's `/link`). It is deliberately NOT `memberId`.
 * While that membership is active, the staff session also carries its
 * `member` / tier claims. To act as a member, use `memberIdFor(session)`;
 * to gate a feature by role, `accessFor(session, role, …)`.
 */
export type SessionUser = {
  id: string;
  email: string;
  memberId: string | null;
  membership: string | null;
  groups: string[];
  claims: string[];
  linkedMemberId: string | null;
};

export type Session = {
  user: SessionUser;
  expiresAt: string;
};

export type MemberDetail = {
  memberId: string;
  email: string;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  address: string | null;
  membership: string | null;
  memberSince: string | null;
  active: boolean;
};

/** The auth app's `staff` row for a user signed in with @sdfwa.org Google. */
export type StaffDetail = {
  userId: string;
  googleSub: string;
  email: string;
  name: string | null;
  groups: string[];
};

/**
 * The full current user from /api/user. Discriminate on which detail row is
 * present: `member` for ProClass contacts (whether or not they hold a tier),
 * `staff` for @sdfwa.org Google sign-ins. Authorize on `claims`.
 */
export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  /** First name, uniform across members (from ProClass) and staff (split from `name`). */
  firstName: string | null;
  /** Last name; may be `""` for single-token names. */
  lastName: string | null;
  memberId: string | null;
  groups: string[];
  claims: string[];
  member: MemberDetail | null;
  staff: StaffDetail | null;
  /** Staff only: the member record this staff login is linked to, or null. */
  linkedMemberId: string | null;
  /**
   * Staff only: the linked member's detail. Never merged into `member` — a
   * linked staff user still has `member: null`. Check `linkedMember.active`
   * if the app should refuse lapsed ProClass contacts.
   */
  linkedMember: MemberDetail | null;
  /**
   * @deprecated Legacy name for `staff`, still sent by the auth app for one
   * release. Read `staff` instead. Will be removed with the `"volunteer"` claim.
   */
  volunteer?: StaffDetail | null;
};
