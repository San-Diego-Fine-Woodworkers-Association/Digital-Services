import { Suspense } from "react";
import { AppLayout } from "@sdwa/components";

import "./globals.css";

export const metadata = {
  title: "Sign in · WCoSD",
  description: "Woodworking Community of San Diego member sign-in",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className="font-sans antialiased"
      >
        <AppLayout theme="light" brand="wcosd">
          <Suspense>{children}</Suspense>
        </AppLayout>
      </body>
    </html>
  );
}
