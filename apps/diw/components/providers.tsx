"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AppLayout, RouterProvider, ToastRegion } from "@sdwa/components";
import { AuthBaseUrlProvider } from "@sdfwa/auth-client/client";
import { AppConfigProvider, type AppConfig } from "@/lib/app-config";

export function Providers({
	config,
	children,
}: {
	config: AppConfig;
	children: React.ReactNode;
}) {
	const router = useRouter();
	return (
		// RouterProvider: React Aria links (NavLink, MenuItem href, Link)
		// navigate with Next's router instead of a full page load.
		<RouterProvider navigate={router.push}>
			<AppLayout theme="light" brand="wcosd">
				<AuthBaseUrlProvider value={config.authBaseUrl}>
					<AppConfigProvider value={config}>{children}</AppConfigProvider>
				</AuthBaseUrlProvider>
				<ToastRegion />
			</AppLayout>
		</RouterProvider>
	);
}
