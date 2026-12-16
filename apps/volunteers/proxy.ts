import { NextRequest, NextResponse } from "next/server";

import { loginUrl } from "@/lib/auth/urls";

/**
 * Sends signed-out visitors to auth. This only checks that a session cookie exists: every page and
 * action behind it still checks permissions on the server.
 */
export function proxy(request: NextRequest) {
	const sessionCookie =
		request.cookies.get("better-auth.session_token") ??
		request.cookies.get("__Secure-better-auth.session_token");
	if (sessionCookie) return NextResponse.next();

	const { pathname, search } = request.nextUrl;
	return NextResponse.redirect(loginUrl(pathname + search));
}

export const config = {
	matcher: ["/admin/:path*", "/me/:path*"],
};
