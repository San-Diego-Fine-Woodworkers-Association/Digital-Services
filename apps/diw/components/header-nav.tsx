"use client";

import { usePathname } from "next/navigation";
import { NavLink } from "@sdwa/components";
import { useSession } from "@sdfwa/auth-client/client";
import { hasGroup } from "@sdfwa/auth-client";

const ADMIN_GROUP = "digital-services";

type HeaderNavProps = {
	groups: string[];
};

export function HeaderNav(props: HeaderNavProps) {
	const session = useSession();
	const pathname = usePathname();
	const groups =
		session.status === "authenticated" ? session.data.user.groups : props.groups;
	const isAdmin = hasGroup(groups, ADMIN_GROUP);

	const isActive = (href: string, exact = false) =>
		exact ? pathname === href : pathname.startsWith(href);

	return (
		<>
			<NavLink href="/fair-registration" isActive={isActive("/fair-registration", true)}>
				Sign Up
			</NavLink>
			<NavLink
				href="/fair-registration/my-registrations"
				isActive={isActive("/fair-registration/my-registrations")}
			>
				My Slots
			</NavLink>
			<NavLink href="/fair-registration/profile" isActive={isActive("/fair-registration/profile")}>
				Profile
			</NavLink>
			{isAdmin && (
				<NavLink href="/fair-registration/admin" isActive={isActive("/fair-registration/admin")}>
					Admin
				</NavLink>
			)}
		</>
	);
}
