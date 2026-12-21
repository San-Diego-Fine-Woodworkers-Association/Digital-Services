"use client";

import { usePathname } from "next/navigation";
import { BookMarked, CalendarPlus, ClipboardList, User } from "lucide-react";
import { BottomNav, BottomNavLink } from "@sdwa/components";

const NAV = [
	{ href: "/fair-registration", label: "Sign Up", icon: CalendarPlus, exact: true },
	{ href: "/fair-registration/my-registrations", label: "My Slots", icon: BookMarked },
	{ href: "/fair-registration/profile", label: "Profile", icon: User },
	{ href: "/fair-registration/manage", label: "Manage", icon: ClipboardList },
];

export function MobileBottomNav() {
	const pathname = usePathname();
	return (
		<BottomNav>
			{NAV.map(({ href, label, icon, exact }) => (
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
