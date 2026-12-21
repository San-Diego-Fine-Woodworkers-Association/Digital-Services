import { Suspense } from "react";
import Image from "next/image";
import mark from "@sdwa/tokens/logos/wcosd-mark-on-light.svg";
import { AppShell } from "@sdwa/components";

import "./globals.css";
import { Providers } from "@/components/providers";
import { HeaderActions } from "@/components/header-actions";
import { HeaderNav } from "@/components/header-nav";
import { MobileBottomNav } from "@/components/mobile-bottom-nav";
import { getSession, getUser, isAdmin as sessionIsAdmin } from "@/lib/auth/session";

export const metadata = {
  title: "Design in Wood · WCoSD",
  description: "Volunteer for the Design in Wood exhibit at the San Diego County Fair",
};

function loadConfig() {
  return {
    authBaseUrl: process.env.AUTH_BASE_URL ?? "https://auth.sdfwa.org",
    appBaseUrl: process.env.APP_BASE_URL ?? "https://diw.sdfwa.org",
  };
}

async function Shell({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  const currentUser = session ? await getUser() : null;
  const isAdmin = sessionIsAdmin(session);
  const groups = session?.user.groups ?? [];
  const headerUser = session
    ? {
        name: currentUser?.name ?? session.user.email,
        email: session.user.email,
        memberId: session.user.memberId ?? null,
      }
    : undefined;

  return (
    <AppShell
      logo={<Image src={mark} alt="" priority className="h-9 w-auto" />}
      title="Design in Wood"
      homeHref="/fair-registration"
      navigation={<HeaderNav groups={groups} />}
      actions={<HeaderActions user={headerUser} />}
      bottomNav={<MobileBottomNav isAdmin={isAdmin} />}
    >
      {children}
    </AppShell>
  );
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <Providers config={loadConfig()}>
          <Suspense>
            <Shell>{children}</Shell>
          </Suspense>
        </Providers>
      </body>
    </html>
  );
}
