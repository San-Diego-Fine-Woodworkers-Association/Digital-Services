import { afterEach, beforeEach, expect, test } from "bun:test";
import { NextRequest } from "next/server";

import { loginUrl } from "@/lib/auth/urls";
import { proxy } from "@/proxy";

const original = { ...process.env };
beforeEach(() => {
	process.env.AUTH_BASE_URL = "https://auth.example.org";
	process.env.APP_BASE_URL = "https://volunteers.example.org";
});
afterEach(() => {
	process.env = { ...original };
});

const redirectOf = (url: string) => new URL(url).searchParams.get("redirect");

test("loginUrl returns to an absolute URL on this app", () => {
	expect(loginUrl("/roles/1?tab=a&b=c")).toStartWith("https://auth.example.org/login?");
	expect(redirectOf(loginUrl("/roles/1?tab=a&b=c"))).toBe(
		"https://volunteers.example.org/roles/1?tab=a&b=c",
	);
});

test("the proxy sends signed-out visitors to auth and back to the page they wanted", () => {
	// The address the container sees isn't the public one, so it must not end up in the redirect.
	const response = proxy(new NextRequest("http://0.0.0.0:3000/admin/board?group=a"));
	expect(response.status).toBe(307);
	expect(redirectOf(response.headers.get("location")!)).toBe(
		"https://volunteers.example.org/admin/board?group=a",
	);
});

test.each(["better-auth.session_token", "__Secure-better-auth.session_token"])(
	"the proxy lets a request with a %s cookie through",
	(cookie) => {
		const request = new NextRequest("http://0.0.0.0:3000/me", {
			headers: { cookie: `${cookie}=x` },
		});
		expect(proxy(request).headers.get("location")).toBeNull();
	},
);
