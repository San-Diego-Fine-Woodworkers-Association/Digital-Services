/**
 * SDFWA-specific columns on Better-Auth's `user` table, as declared to
 * Better-Auth (`user.additionalFields`).
 *
 * Every field is `input: false`. Better-Auth's public `POST
 * /api/auth/update-user` endpoint writes any additional field that is not
 * `input: false` straight from the request body, so without this a signed-in
 * user could set their own `membership` (→ `member` + `tier:*` claims),
 * `memberId`, `groupsJson` (→ Workspace groups such as `digital-services`) or
 * `linkedMemberId`. These are only ever written server-side through
 * `internalAdapter` / Drizzle, which do not go through input parsing.
 */
export const USER_ADDITIONAL_FIELDS = {
  accountOrigin: { type: "string", input: false },
  memberId: { type: "string", input: false },
  membership: { type: "string", input: false },
  groupsJson: { type: "string", input: false },
  // Mirror of staff_member_link.member_id (see lib/link/service.ts).
  linkedMemberId: { type: "string", input: false },
  // The linked member's membership while active (grants member claims).
  linkedMembership: { type: "string", input: false },
} as const;
