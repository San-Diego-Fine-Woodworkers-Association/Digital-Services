"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@sdfwa/ui/components/button";
import { AccountButton } from "@/components/account-button";
import { useAppConfig } from "@/lib/app-config";

type HeaderActionsProps = {
	user: { firstName: string; lastName: string } | undefined;
};

export function HeaderActions({ user }: HeaderActionsProps) {
	const pathname = usePathname();
	const { authBaseUrl, appBaseUrl } = useAppConfig();

	if (!user) {
		const returnTo = encodeURIComponent(`${appBaseUrl}${pathname}`);
		return (
			<Button variant="outline" asChild>
				<Link href={`${authBaseUrl}/login?redirect=${returnTo}`}>Sign In</Link>
			</Button>
		);
	}

	return (
		<AccountButton
			firstName={user.firstName}
			lastName={user.lastName}
			dropdownGroups={[
				{
					items: [
						{
							label: "Sign Out",
							onClick: () =>
								window.location.assign(
									`${authBaseUrl}/logout?redirect=${encodeURIComponent(appBaseUrl)}`,
								),
						},
					],
				},
			]}
		/>
	);
}
