/** Links to the auth app. No `next/headers`, so `proxy.ts` can use these too. */

export const authBaseUrl = () => process.env.AUTH_BASE_URL ?? "https://auth.sdfwa.org";
export const appBaseUrl = () => process.env.APP_BASE_URL ?? "https://volunteers.sdfwa.org";

/** Auth's login page, returning to `path` on this app afterwards. */
export function loginUrl(path: string): string {
	// Auth resolves a relative redirect against itself, so it has to be absolute.
	return `${authBaseUrl()}/login?redirect=${encodeURIComponent(new URL(path, appBaseUrl()).href)}`;
}
