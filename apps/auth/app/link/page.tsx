import { redirect } from "next/navigation";

import { Card, CardContent, Link, Notification } from "@sdwa/components";

import { getSessionState } from "@/lib/auth/staff-session";
import { isLinkResult, LINK_RESULTS, linkPagePath } from "@/lib/link/rules";
import { getLinkForStaff, findActiveMemberById, memberDisplayName } from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

import { LinkRequestForm } from "./link-request-form";

type SearchParams = Promise<{ returnTo?: string; result?: string }>;

/**
 * /link — lets a signed-in staff (@sdfwa.org) user prove which member record
 * is theirs. Consumer apps send staff here via `linkUrl(returnTo)` /
 * `requireLinkedMember` from @sdfwa/auth-client.
 */
export default async function LinkPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const returnTo = validateRedirect(params.returnTo);
  const result = isLinkResult(params.result) ? LINK_RESULTS[params.result] : null;

  const state = await getSessionState();
  if (state.kind === "signed_out") {
    redirect(`/login?redirect=${encodeURIComponent(linkPagePath({ returnTo }))}`);
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <div className="w-full max-w-sm">
        <Card>
          <CardContent className="p-6">
            <div className="flex w-full flex-col gap-5">
              <div className="flex flex-col items-center gap-2 text-center">
                <h1
                  className="text-lg font-thin mb-2"
                  style={{ fontFamily: "Cardo, Franklin Gothic" }}
                >
                  San Diego Fine Woodworkers
                </h1>
                <h1 className="text-3xl font-bold mb-2">Link your member record</h1>
              </div>

              {result && (
                <Notification
                  variant={result.tone === "success" ? "success" : "error"}
                  title={result.text}
                />
              )}

              {state.kind === "member" ? (
                <NotStaff />
              ) : (
                <StaffBody
                  userId={state.staff.userId}
                  email={state.staff.email}
                  returnTo={returnTo}
                />
              )}

              {returnTo && (
                <Link href={returnTo} variant="secondary" className="w-full">
                  Back to where you were
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}

async function StaffBody({
  userId,
  email,
  returnTo,
}: {
  userId: string;
  email: string;
  returnTo: string | null;
}) {
  const link = await getLinkForStaff(userId);
  if (link) {
    const member = await findActiveMemberById(link.memberId);
    const name = member
      ? memberDisplayName(member.firstName, member.lastName) ?? "your member record"
      : "a member record that is no longer active";
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p>
          Your staff account <strong>{email}</strong> is linked to{" "}
          <strong>{name}</strong>.
        </p>
        <p className="text-muted-foreground text-xs">
          Wrong person? Email{" "}
          <a
            href="mailto:digital-services@sdfwa.org"
            className="font-medium underline underline-offset-4"
          >
            digital-services@sdfwa.org
          </a>{" "}
          to change it.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        You&apos;re signed in as <strong>{email}</strong>. Some SDFWA apps need
        to know which member you are. Enter the email on your ProClass member
        record and we&apos;ll send that address a confirmation link.
      </p>
      <LinkRequestForm returnTo={returnTo} />
      <p className="text-muted-foreground text-xs">
        Can&apos;t get email at your member address? Ask{" "}
        <a
          href="mailto:digital-services@sdfwa.org"
          className="font-medium underline underline-offset-4"
        >
          digital-services@sdfwa.org
        </a>{" "}
        to link you.
      </p>
    </div>
  );
}

function NotStaff() {
  return (
    <div className="flex flex-col gap-3 text-sm">
      <p>
        Linking is for SDFWA staff accounts (<strong>@sdfwa.org</strong>). You&apos;re
        signed in with a member login, which already identifies your member
        record.
      </p>
      <p className="text-muted-foreground text-xs">
        If you have a staff account, sign out and sign in with it, then open
        the link again.
      </p>
    </div>
  );
}
