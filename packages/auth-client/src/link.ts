/**
 * Staff ↔ member linking helpers. Pure (no fetch, no env reads): safe in
 * Next.js middleware and client components.
 *
 * A staff (@sdfwa.org) login is a separate identity from that person's member
 * login. Linking them once at auth's `/link` page (from either side) makes
 * the STAFF session carry both roles: `linkedMemberId`, plus the linked
 * member's `member` / `tier:*` claims while that membership is active. It is
 * never copied into `memberId`. A member login never gains staff claims or
 * groups from a link: linking from a member session ends in the staff one.
 *
 * For gating features by role, prefer `accessFor` (./access).
 */

/** The role a feature needs; auth's /link page tailors itself to it. */
export type LinkNeed = "member" | "staff";

import type { Session } from "./types";

const DEFAULT_AUTH_BASE_URL = "https://auth.sdfwa.org";

/** The linked member ID for a staff session, or null (not linked / not staff / signed out). */
export function getLinkedMemberId(
  session: Pick<Session, "user"> | null | undefined,
): string | null {
  return session?.user.linkedMemberId ?? null;
}

/**
 * URL of auth's `/link` page. After linking (or if already linked) the user
 * gets a way back to `returnTo`. Pass `need` for the role the feature needs,
 * so the page explains itself.
 *
 * Use an ABSOLUTE `returnTo` on your own app (built from `APP_BASE_URL`); a
 * relative path would be resolved against the auth app. Auth only honors
 * `sdfwa.org`, `*.sdfwa.org` and `localhost` targets.
 */
export function linkUrl(
  returnTo: string,
  options: { authBaseUrl?: string; need?: LinkNeed } = {},
): string {
  const base = (options.authBaseUrl ?? DEFAULT_AUTH_BASE_URL).replace(/\/$/, "");
  const qs = new URLSearchParams();
  if (options.need) qs.set("need", options.need);
  qs.set("returnTo", returnTo);
  return `${base}/link?${qs.toString()}`;
}

/**
 * URL of auth's login page, coming back to `returnTo` (absolute, as for
 * `linkUrl`). With `need`, the page shows only that way in: `staff` is just
 * "Continue with Google"; `member` is just the ProClass username + Member ID
 * form. Without it, the page is the general sign-in.
 */
export function loginUrl(
  returnTo: string,
  options: { authBaseUrl?: string; need?: LinkNeed } = {},
): string {
  const base = (options.authBaseUrl ?? DEFAULT_AUTH_BASE_URL).replace(/\/$/, "");
  const need = options.need ? `&need=${options.need}` : "";
  return `${base}/login?redirect=${encodeURIComponent(returnTo)}${need}`;
}

/** Thrown by `requireLinkedMember` when no `redirect` function is supplied. */
export class LinkRequiredError extends Error {
  readonly url: string;
  constructor(url: string) {
    super("LinkRequired");
    this.name = "LinkRequiredError";
    this.url = url;
  }
}
