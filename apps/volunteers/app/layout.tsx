import { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Image from "next/image";

import "@sdfwa/ui/globals.css";
import { AppLayout } from "@sdfwa/ui/components/layouts/app-layout";
import { Logo } from "@sdfwa/ui/components/logo";
import { HeaderActions } from "@/components/header-actions";
import { HeaderNav } from "@/components/header-nav";
import { Providers } from "@/components/providers";
import { getUser } from "@/lib/auth/session";
import { appBaseUrl, authBaseUrl } from "@/lib/auth/urls";

const fontSans = Geist({
	subsets: ["latin"],
	variable: "--font-sans",
});

const fontMono = Geist_Mono({
	subsets: ["latin"],
	variable: "--font-mono",
});

export const metadata: Metadata = {
	title: "SDFWA Volunteers",
	description: "Volunteer roles at the San Diego Fine Woodworkers Association.",
};

async function AppShell({ children }: { children: React.ReactNode }) {
	const user = await getUser();

	return (
		<AppLayout
			logo={
				<Logo>
					<Image src="/images/full-logo.png" alt="SDFWA Logo" width={1090} height={746} />
				</Logo>
			}
			navigation={<HeaderNav />}
			actions={
				<HeaderActions
					user={user ? { firstName: user.firstName ?? user.name, lastName: user.lastName ?? "" } : undefined}
				/>
			}
		>
			{children}
		</AppLayout>
	);
}

export default function RootLayout({
	children,
}: Readonly<{
	children: React.ReactNode;
}>) {
	return (
		<html lang="en" suppressHydrationWarning>
			<body className={`${fontSans.variable} ${fontMono.variable} font-sans antialiased`}>
				<Providers config={{ authBaseUrl: authBaseUrl(), appBaseUrl: appBaseUrl() }}>
					<Suspense>
						<AppShell>{children}</AppShell>
					</Suspense>
				</Providers>
			</body>
		</html>
	);
}
