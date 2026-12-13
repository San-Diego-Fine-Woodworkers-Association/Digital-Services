import { NextResponse, type NextRequest } from "next/server";

import { getSessionState } from "@/lib/auth/staff-session";
import { linkPagePath } from "@/lib/link/rules";
import { redeemLinkToken } from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

/**
 * GET /link/confirm?token=…&returnTo=… — the URL in the staff→member link
 * email (sent to the MEMBER's address).
 *
 * - Signed out: bounce through /login and come back here; the token is not
 *   touched.
 * - Signed in as a member, or as a different staff user: `wrong_account`;
 *   the token is not consumed (so an email link-scanner or the wrong browser
 *   can't burn it).
 * - Signed in as the staff user the token is bound to: consume it once and
 *   create the link.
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

  const result = await redeemLinkToken({
    token,
    sessionUserId: state.staff.userId,
  });
  return go(linkPagePath({ result, returnTo }));
}
