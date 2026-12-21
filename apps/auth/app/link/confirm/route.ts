import { NextResponse, type NextRequest } from "next/server";

import { getSessionState } from "@/lib/auth/staff-session";
import { log } from "@/lib/observability";
import { linkPagePath } from "@/lib/link/rules";
import { redeemMemberLinkToken } from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

/**
 * GET /link/confirm?token=…&returnTo=… — the URL in the "confirm linking"
 * email sent to a MEMBER's address when a staff user entered that member's
 * email + Member ID on a browser the member hasn't verified.
 *
 * - Signed out: bounce through /login and come back here; the token is not
 *   touched.
 * - Signed in as a member, or as a different staff user: `wrong_account`;
 *   the token is not consumed (an email link scanner or the wrong browser
 *   can't burn it).
 * - Signed in as the staff user who asked: consume it once, link, and go
 *   back to returnTo.
 *
 * Never creates or replaces a session: the staff session stays a staff
 * session.
 */
export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  const returnTo = validateRedirect(req.nextUrl.searchParams.get("returnTo"));
  const origin = process.env.BETTER_AUTH_URL ?? req.nextUrl.origin;

  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin));
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    return res;
  };

  if (!token) return go(linkPagePath({ result: "invalid", returnTo }));

  const state = await getSessionState(req.headers);
  if (state.kind === "signed_out") {
    const here = `${req.nextUrl.pathname}${req.nextUrl.search}`;
    return go(`/login?redirect=${encodeURIComponent(here)}`);
  }
  if (state.kind !== "staff") {
    return go(linkPagePath({ result: "wrong_account", returnTo }));
  }

  const result = await redeemMemberLinkToken({
    token,
    sessionUserId: state.staff.userId,
  });
  log(result === "linked" ? "info" : "warn", "member_link_confirmed", {
    staffUserId: state.staff.userId,
    result,
  });
  if ((result === "linked" || result === "already_linked") && returnTo) {
    return go(returnTo);
  }
  return go(linkPagePath({ result, returnTo }));
}
