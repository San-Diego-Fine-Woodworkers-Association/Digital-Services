"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavButton } from "@sdfwa/ui/components/nav-button";

export function HeaderNav() {
	const pathname = usePathname();

	return (
		<NavButton asChild isActive={pathname === "/"}>
			<Link href="/">Home</Link>
		</NavButton>
	);
}
