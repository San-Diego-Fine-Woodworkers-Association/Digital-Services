import { cookies } from "next/headers";
import {
	getCurrentUser as fetchCurrentUser,
	getServerSession as fetchSession,
} from "@sdfwa/auth-client/server";
import type { CurrentUser, Session } from "@sdfwa/auth-client/types";

export { loginUrl } from "./urls";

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
