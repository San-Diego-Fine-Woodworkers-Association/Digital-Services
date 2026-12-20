import { Suspense } from "react";
import { AppLayout } from "@sdwa/components";

import "./globals.css";

export const metadata = {
  title: "SDFWA Sign In",
  description: "San Diego Fine Woodworkers Association single sign-on",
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
