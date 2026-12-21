"use client";

import { usePathname } from "next/navigation";
import { BookMarked, CalendarPlus, ShieldCheck, User } from "lucide-react";
import { BottomNav, BottomNavLink } from "@sdwa/components";

type NavItem = {
	href: string;
	label: string;
	icon: typeof CalendarPlus;
	exact?: boolean;
};

const BASE_NAV: NavItem[] = [
	{ href: "/fair-registration", label: "Sign Up", icon: CalendarPlus, exact: true },
	{ href: "/fair-registration/my-registrations", label: "My Slots", icon: BookMarked },
	{ href: "/fair-registration/profile", label: "Profile", icon: User },
];

export function MobileBottomNav({ isAdmin }: { isAdmin?: boolean }) {
	const pathname = usePathname();

	const items: NavItem[] = isAdmin
		? [...BASE_NAV, { href: "/fair-registration/admin", label: "Admin", icon: ShieldCheck }]
		: BASE_NAV;

	return (
		<BottomNav>
			{items.map(({ href, label, icon, exact }) => (
				<BottomNavLink
					key={href}
					href={href}
					icon={icon}
					isActive={exact ? pathname === href : pathname.startsWith(href)}
				>
					{label}
				</BottomNavLink>
			))}
		</BottomNav>
	);
}
