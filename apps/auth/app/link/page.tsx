import { redirect } from "next/navigation";

import { Card, CardContent, Link, Notification } from "@sdwa/components";

import { getSessionState, type MemberSession, type StaffSession } from "@/lib/auth/staff-session";
import {
  isLinkResult,
  LINK_RESULTS,
  linkPagePath,
  parseLinkNeed,
  type LinkNeed,
} from "@/lib/link/rules";
import {
  findActiveMemberById,
  getLinkForMember,
  getLinkForStaff,
  getStaffEmail,
  memberDisplayName,
} from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

import { LinkMemberForm, LinkStaffButton } from "./link-forms";
import { BrandLogo } from "@/components/brand-logo";

type SearchParams = Promise<{ returnTo?: string; result?: string; need?: string }>;

const HELP_EMAIL = "digital-services@sdfwa.org";

/**
 * /link — connect someone's staff (@sdfwa.org Google) and member logins, so
 * one sign-in carries both roles. Consumer apps send people here with
 * `linkUrl(returnTo, { need })` from @sdfwa/auth-client when they're signed
 * in but missing a role:
 *
 * - Signed in as staff, missing `member`: enter the member email + Member ID.
 * - Signed in as a member, missing `staff`: sign in with Google; the link is
 *   made on the way back and the session becomes the staff one.
 */
export default async function LinkPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const returnTo = validateRedirect(params.returnTo);
  const need = parseLinkNeed(params.need);
  const result = isLinkResult(params.result) ? LINK_RESULTS[params.result] : null;

  const state = await getSessionState();
  if (state.kind === "signed_out") {
    redirect(
      `/login?redirect=${encodeURIComponent(linkPagePath({ need, returnTo }))}${need ? `&need=${need}` : ""}`,
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-4 sm:p-6">
      <div className="w-full max-w-sm">
        <Card>
          <CardContent className="p-5 sm:p-6">
            <div className="flex w-full flex-col gap-5">
              <div className="flex flex-col items-center gap-2 text-center">
                <BrandLogo className="mb-1 h-16 w-auto sm:mb-3 sm:h-20" />
                <h1 className="text-3xl">Link your accounts</h1>
              </div>

              {result && (
                <Notification
                  variant={result.tone === "success" ? "success" : "error"}
                  title={result.text}
                />
              )}

              {state.kind === "member" ? (
                <MemberBody member={state.member} need={need} returnTo={returnTo} />
              ) : (
                <StaffBody staff={state.staff} need={need} returnTo={returnTo} />
              )}

              {returnTo && (
                <Link href={returnTo} variant="outline" className="w-full justify-center">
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

function Help() {
  return (
    <p className="text-muted-foreground text-xs">
      Something wrong? Email{" "}
      <a href={`mailto:${HELP_EMAIL}`} className="font-medium underline underline-offset-4">
        {HELP_EMAIL}
      </a>
      .
    </p>
  );
}

async function StaffBody({
  staff,
  need,
  returnTo,
}: {
  staff: StaffSession;
  need: LinkNeed | null;
  returnTo: string | null;
}) {
  const link = await getLinkForStaff(staff.userId);
  if (link) {
    const member = await findActiveMemberById(link.memberId);
    const name = member
      ? memberDisplayName(member.firstName, member.lastName) ?? "your member record"
      : "a member record that is no longer active";
    return (
      <div className="flex flex-col gap-3 text-sm">
        <p>
          Your staff account <strong>{staff.email}</strong> is linked to{" "}
          <strong>{name}</strong>.
        </p>
        {!staff.isMember && (
          <Notification
            variant="info"
            title="That membership isn't active in ProClass, so member sign-ups aren't available. Renewing in ProClass turns them back on."
          />
        )}
        <Help />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {need === "member" ? (
          <>
            That needs a WCoSD membership. You&apos;re signed in with your staff
            account <strong>{staff.email}</strong>. Link your member record to
            it once, and this sign-in works for both.
          </>
        ) : (
          <>
            You&apos;re signed in with your staff account <strong>{staff.email}</strong>.
            Link your member record to it, and this sign-in works for both.
          </>
        )}
      </p>
      <LinkMemberForm returnTo={returnTo} />
      <Help />
    </div>
  );
}

async function MemberBody({
  member,
  need,
  returnTo,
}: {
  member: MemberSession;
  need: LinkNeed | null;
  returnTo: string | null;
}) {
  if (need === "member") {
    return (
      <div className="flex flex-col gap-3 text-sm">
        {member.isMember ? (
          <p>You&apos;re already signed in as a member.</p>
        ) : (
          <p>
            Your membership isn&apos;t active in ProClass, so member sign-ups
            aren&apos;t available. Renewing in ProClass turns them back on.
          </p>
        )}
        <Help />
      </div>
    );
  }

  const link = member.memberId ? await getLinkForMember(member.memberId) : null;
  if (link) {
    const staffEmail = await getStaffEmail(link.authUserId);
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm">
          Your member record is linked to the staff account{" "}
          <strong>{staffEmail ?? "on file"}</strong>. Sign in with it to
          continue.
        </p>
        <LinkStaffButton returnTo={returnTo} need={need} label="Sign in with Google" />
        <Help />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm">
        {need === "staff" ? (
          <>
            That&apos;s for WCoSD staff. You&apos;re signed in as a member. Sign
            in once with your <strong>@sdfwa.org</strong> Google account and
            we&apos;ll link it to your member record, so that sign-in works for
            both.
          </>
        ) : (
          <>
            Have a WCoSD staff account? Sign in once with your{" "}
            <strong>@sdfwa.org</strong> Google account and we&apos;ll link it to
            your member record, so that sign-in works for both.
          </>
        )}
      </p>
      <LinkStaffButton returnTo={returnTo} need={need} />
      <p className="text-muted-foreground text-xs">
        Only WCoSD staff have @sdfwa.org accounts.
      </p>
      <Help />
    </div>
  );
}
