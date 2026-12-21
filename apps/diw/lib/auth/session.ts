import { cookies } from "next/headers";
import {
	getServerSession as fetchSession,
	getCurrentUser as fetchCurrentUser,
} from "@sdfwa/auth-client/server";
import {
	accessFor,
	hasGroup,
	isStaff,
	loginUrl as authLoginUrl,
	memberIdFor,
	type Access,
	type Role,
} from "@sdfwa/auth-client";
import type { CurrentUser, Session } from "@sdfwa/auth-client/types";

/** Who can use Manage: staff in this Google group (an admin group comes later). */
export const ADMIN_GROUP = "digital-services";

export function authBaseUrl(): string {
	return process.env.AUTH_BASE_URL ?? "https://auth.sdfwa.org";
}

/** An absolute URL on this app, for auth's `returnTo` / `redirect`. */
export function appUrl(path: string): string {
	if (path.startsWith("http")) return path;
	const appBase = process.env.APP_BASE_URL ?? "https://diw.sdfwa.org";
	return `${appBase}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function loginUrl(redirectPath: string): string {
	return authLoginUrl(appUrl(redirectPath), { authBaseUrl: authBaseUrl() });
}

async function cookieHeader(): Promise<string> {
	return (await cookies())
		.getAll()
		.map((c) => `${c.name}=${c.value}`)
		.join("; ");
}

export async function getSession(): Promise<Session | null> {
	return fetchSession(await cookieHeader());
}

export async function getUser(): Promise<CurrentUser | null> {
	return fetchCurrentUser(await cookieHeader());
}

/**
 * What a page or button needing `role` should do for this session: go ahead,
 * sign in, link accounts at auth (with a URL back to `path`), or explain the
 * membership isn't active. See `accessFor` in @sdfwa/auth-client.
 */
export function accessTo(session: Session | null, role: Role, path: string): Access {
	return accessFor(session, role, { returnTo: appUrl(path), authBaseUrl: authBaseUrl() });
}

/** Staff in ADMIN_GROUP: may use Manage. */
export function isAdmin(session: Session | null | undefined): boolean {
	if (!session) return false;
	return isStaff(session.user.claims ?? []) && hasGroup(session.user.groups ?? [], ADMIN_GROUP);
}

export async function requireSession(): Promise<Session> {
	const s = await getSession();
	if (!s) throw new Error("Unauthorized");
	return s;
}

export async function requireAdmin(): Promise<Session> {
	const s = await requireSession();
	if (!isAdmin(s)) throw new Error("Forbidden");
	return s;
}

export type ActingMember = {
	memberId: string;
	name: string;
	email: string;
	address: string;
	phone: string;
};

/**
 * The member this session acts as for sign-ups: a member login, or a staff
 * login linked to an active member (then the member record's name, email
 * and contact details, so registrations look the same either way). Null
 * without the member role.
 */
export async function actingMember(session?: Session | null): Promise<ActingMember | null> {
	const s = session === undefined ? await getSession() : session;
	const memberId = memberIdFor(s);
	if (!s || !memberId) return null;
	const user = await getUser();
	const record = user?.member ?? user?.linkedMember ?? null;
	const name =
		[record?.firstName, record?.lastName].filter(Boolean).join(" ") || user?.name || s.user.email;
	return {
		memberId,
		name,
		email: record?.email ?? s.user.email,
		address: record?.address ?? "",
		phone: record?.phone ?? "",
	};
}

/** Just the member ID (no /api/user call). */
export function actingMemberId(session: Session | null): string | null {
	return memberIdFor(session);
}
