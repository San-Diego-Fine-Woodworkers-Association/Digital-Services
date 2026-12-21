import { NextResponse, type NextRequest } from "next/server";

import { getSessionState } from "@/lib/auth/staff-session";
import { log } from "@/lib/observability";
import { STAFF_LINK_COOKIE, linkPagePath } from "@/lib/link/rules";
import { completeStaffLink } from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

/**
 * GET /link/complete?returnTo=… — where Google sign-in lands during "link my
 * staff account" (member → staff, step 2). The browser carries the
 * single-use token in an httpOnly cookie set by `startStaffLinkAction`.
 *
 * Signed in as staff now: redeem the token for this staff user and link,
 * then straight back to returnTo (or /link with the result).
 * Anything else (Google failed, cookie missing or expired): back to /link
 * with a reason. The cookie is cleared either way.
 */
export async function GET(req: NextRequest) {
  const returnTo = validateRedirect(req.nextUrl.searchParams.get("returnTo"));
  const origin = process.env.BETTER_AUTH_URL ?? req.nextUrl.origin;
  const token = req.cookies.get(STAFF_LINK_COOKIE)?.value;

  const go = (path: string) => {
    const res = NextResponse.redirect(new URL(path, origin));
    res.headers.set("Cache-Control", "no-store");
    res.headers.set("Referrer-Policy", "no-referrer");
    res.cookies.set(STAFF_LINK_COOKIE, "", { path: "/link", maxAge: 0 });
    return res;
  };

  const state = await getSessionState(req.headers);
  if (state.kind !== "staff") {
    return go(linkPagePath({ need: "staff", returnTo, result: "google_failed" }));
  }
  if (!token) return go(linkPagePath({ returnTo, result: "invalid" }));

  const result = await completeStaffLink({ token, staffUserId: state.staff.userId });
  log(result === "linked" ? "info" : "warn", "member_link_by_staff_signin", {
    staffUserId: state.staff.userId,
    result,
  });
  if ((result === "linked" || result === "already_linked") && returnTo) {
    return go(returnTo);
  }
  return go(linkPagePath({ returnTo, result }));
}
