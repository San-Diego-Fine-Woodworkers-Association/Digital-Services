"use client";

import { usePathname } from "next/navigation";
import { NavLink } from "@sdwa/components";

const NAV = [
	{ href: "/fair-registration", label: "Sign Up", exact: true },
	{ href: "/fair-registration/my-registrations", label: "My Slots" },
	{ href: "/fair-registration/profile", label: "Profile" },
	// Shown to everyone: staff may only know this site's address. The page
	// itself sends people to sign in or link a staff account as needed.
	{ href: "/fair-registration/manage", label: "Manage" },
];

export function HeaderNav() {
	const pathname = usePathname();
	return (
		<>
			{NAV.map(({ href, label, exact }) => (
				<NavLink
					key={href}
					href={href}
					isActive={exact ? pathname === href : pathname.startsWith(href)}
				>
					{label}
				</NavLink>
			))}
		</>
	);
}
