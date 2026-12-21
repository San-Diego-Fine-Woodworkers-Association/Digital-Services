"use server";

import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";

import { getOrCreateDeviceId } from "@/lib/auth/device-id";
import { maskEmail } from "@/lib/auth/mask-email";
import { checkLimit } from "@/lib/auth/rate-limit";
import { sendMagicLink } from "@/lib/email/resend";
import { getSessionState } from "@/lib/auth/staff-session";
import { log } from "@/lib/observability";
import {
  LINK_RATE_PER_MEMBER_ID,
  LINK_RATE_PER_STAFF,
  LINK_TOKEN_TTL_MS,
  STAFF_LINK_COOKIE,
  buildLinkConfirmUrl,
  linkPagePath,
  normalizeEmail,
  normalizeMemberId,
  parseLinkNeed,
  type LinkResult,
} from "@/lib/link/rules";
import {
  getLinkForMember,
  issueMemberLinkToken,
  linkByMemberCredentials,
  startStaffLink,
} from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

/*
 * Server actions get Next's built-in Origin/Host CSRF check, which matters
 * here because every *.sdfwa.org site is same-site with auth (SameSite=Lax
 * alone wouldn't stop a cross-subdomain form post).
 */

export type LinkMemberState = {
  result:
    | LinkResult
    | "email_sent"
    | "missing_fields"
    | "signed_out"
    | "not_staff"
    | null;
  /** Masked member email, for "email_sent". */
  sentTo?: string;
};

/**
 * Staff → member. Signed in with a staff (Google) account, the person enters
 * the email and Member ID on their member record. On a browser that member
 * has verified, it links and goes straight back to returnTo (or /link with
 * the result). On any other browser, it emails the member's address a
 * confirmation link, like member sign-in's new-device step.
 */
export async function linkMemberAction(
  _prev: LinkMemberState,
  formData: FormData,
): Promise<LinkMemberState> {
  const state = await getSessionState();
  if (state.kind === "signed_out") return { result: "signed_out" };
  if (state.kind !== "staff") return { result: "not_staff" };

  const email = normalizeEmail(formData.get("email"));
  const memberId = normalizeMemberId(formData.get("memberId"));
  if (!email || !memberId) return { result: "missing_fields" };

  const staffLimit = checkLimit(
    `link:staff:${state.staff.userId}`,
    LINK_RATE_PER_STAFF.max,
    LINK_RATE_PER_STAFF.windowMs,
  );
  const memberLimit = checkLimit(
    `link:member:${memberId}`,
    LINK_RATE_PER_MEMBER_ID.max,
    LINK_RATE_PER_MEMBER_ID.windowMs,
  );
  if (!staffLimit.ok || !memberLimit.ok) return { result: "rate_limited" };

  const deviceId = await getOrCreateDeviceId();
  const returnTo = validateRedirect(formData.get("returnTo")?.toString());
  const outcome = await linkByMemberCredentials({
    staffUserId: state.staff.userId,
    email,
    memberId,
    deviceId,
  });

  if (outcome.kind === "confirm_by_email") {
    const { member } = outcome;
    const { token } = await issueMemberLinkToken({
      staffUserId: state.staff.userId,
      memberId: member.memberId,
      deviceId,
    });
    const h = await headers();
    const baseUrl =
      process.env.BETTER_AUTH_URL ?? `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const staffEmail = state.staff.email;
    after(async () => {
      try {
        await sendMagicLink({
          to: member.email!,
          url: buildLinkConfirmUrl(baseUrl, token, returnTo),
          firstName: member.firstName ?? null,
          purpose: "member_link",
          staffEmail,
        });
      } catch (err) {
        log("error", "member_link_email_failed", {
          staffUserId: state.staff.userId,
          err: err instanceof Error ? err.message : String(err),
        });
      }
    });
    log("info", "member_link_email_sent", { staffUserId: state.staff.userId });
    return { result: "email_sent", sentTo: maskEmail(member.email ?? "") };
  }

  const { result } = outcome;
  log(result === "linked" ? "info" : "warn", "member_link_by_member_id", {
    staffUserId: state.staff.userId,
    result,
  });
  if (result !== "linked" && result !== "already_linked") return { result };

  // Linked: straight back to what they were doing, if anything.
  redirect(returnTo ?? linkPagePath({ result }));
}

export type StartStaffLinkResult =
  | { ok: true; callbackURL: string; errorCallbackURL: string }
  | { ok: false; reason: "signed_out" | "not_member" };

/**
 * Member → staff, step 1. Signed in as a member, the person is about to sign
 * in with Google. Issue a single-use token for their member ID and keep it
 * in an httpOnly cookie on this browser; /link/complete redeems it once
 * Google signs them in as staff. If this member is already linked, skip the
 * token: signing in with that Google account is all they need.
 */
export async function startStaffLinkAction(
  rawReturnTo: string | null,
  rawNeed: string | null,
): Promise<StartStaffLinkResult> {
  const state = await getSessionState();
  if (state.kind === "signed_out") return { ok: false, reason: "signed_out" };
  if (state.kind !== "member" || !state.member.memberId) {
    return { ok: false, reason: "not_member" };
  }
  const returnTo = validateRedirect(rawReturnTo);
  const need = parseLinkNeed(rawNeed);
  const errorCallbackURL = linkPagePath({ need, returnTo, result: "google_failed" });

  if (await getLinkForMember(state.member.memberId)) {
    return { ok: true, callbackURL: returnTo ?? linkPagePath(), errorCallbackURL };
  }

  const { token } = await startStaffLink({
    memberUserId: state.member.userId,
    memberId: state.member.memberId,
    deviceId: await getOrCreateDeviceId(),
  });
  (await cookies()).set(STAFF_LINK_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    // Lax: sent on the top-level redirect back from Google.
    sameSite: "lax",
    path: "/link",
    maxAge: Math.floor(LINK_TOKEN_TTL_MS / 1000),
  });
  const qs = new URLSearchParams();
  if (returnTo) qs.set("returnTo", returnTo);
  const q = qs.toString();
  return {
    ok: true,
    callbackURL: q ? `/link/complete?${q}` : "/link/complete",
    errorCallbackURL,
  };
}
