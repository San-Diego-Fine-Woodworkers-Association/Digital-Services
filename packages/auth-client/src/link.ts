/**
 * Staff ↔ member linking helpers. Pure (no fetch, no env reads): safe in
 * Next.js middleware and client components.
 *
 * A staff (@sdfwa.org) login is a separate identity from that person's member
 * login. When an app needs to know which member a staff user is, the staff
 * user links once at auth's `/link` page; afterwards their session carries
 * `linkedMemberId`. It is never copied into `memberId` and grants no
 * `member` / tier claims.
 */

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
 * gets a way back to `returnTo`.
 *
 * Use an ABSOLUTE `returnTo` on your own app (built from `APP_BASE_URL`); a
 * relative path would be resolved against the auth app. Auth only honors
 * `sdfwa.org`, `*.sdfwa.org` and `localhost` targets.
 */
export function linkUrl(
  returnTo: string,
  options: { authBaseUrl?: string } = {},
): string {
  const base = (options.authBaseUrl ?? DEFAULT_AUTH_BASE_URL).replace(/\/$/, "");
  return `${base}/link?returnTo=${encodeURIComponent(returnTo)}`;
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
