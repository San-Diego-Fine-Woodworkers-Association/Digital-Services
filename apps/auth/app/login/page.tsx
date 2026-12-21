import { redirect } from "next/navigation";

import { getServerSession } from "@/lib/auth/get-session";
import { safeRedirect } from "@/lib/safe-redirect";
import { LoginForm } from "@/components/login-form";
import { parseLinkNeed } from "@/lib/link/rules";

type SearchParams = Promise<{ redirect?: string; need?: string }>;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { redirect: redirectParam, need: needParam } = await searchParams;
  const need = parseLinkNeed(needParam);
  const redirectTo = safeRedirect(redirectParam);
  const session = await getServerSession();
  if (session?.user) redirect(redirectTo);
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-sm">
        <LoginForm redirectTo={redirectTo} need={need} />
      </div>
    </main>
  );
}
