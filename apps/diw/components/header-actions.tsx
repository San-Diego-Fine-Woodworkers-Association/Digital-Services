"use client";

import { AccountMenu, Link } from "@sdwa/components";
import { useSession } from "@sdfwa/auth-client/client";
import { useAppConfig } from "@/lib/app-config";

type HeaderActionsProps = {
	user: { name: string; email: string; memberId: string | null } | undefined;
};

export function HeaderActions({ user: propsUser }: HeaderActionsProps) {
	const session = useSession();
	const { authBaseUrl, appBaseUrl } = useAppConfig();

	const user =
		propsUser ??
		(session.status === "authenticated"
			? { name: session.data.user.email, email: session.data.user.email, memberId: null }
			: undefined);

	if (!user) {
		const redirectAbs =
			typeof window !== "undefined"
				? window.location.origin + window.location.pathname
				: `${appBaseUrl}/fair-registration`;
		const signInHref = `${authBaseUrl}/login?redirect=${encodeURIComponent(redirectAbs)}`;
		return (
			<Link variant="outline" href={signInHref}>
				Sign In
			</Link>
		);
	}

	async function signOut() {
		await fetch(`${authBaseUrl}/api/auth/sign-out`, {
			method: "POST",
			credentials: "include",
			headers: { "Content-Type": "application/json" },
			body: "{}",
		});
		// Hard navigation so useSession remounts and re-fetches
		// instead of holding onto its stale "authenticated" state.
		window.location.assign("/fair-registration");
	}

	return (
		<AccountMenu
			name={user.name}
			detail={user.memberId ? `Member ${user.memberId}` : user.email}
			onSignOut={signOut}
		/>
	);
}
