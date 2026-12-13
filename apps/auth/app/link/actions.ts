"use server";

import { after } from "next/server";

import { getOrCreateDeviceId } from "@/lib/auth/device-id";
import { getSessionState } from "@/lib/auth/staff-session";
import { sendMagicLink } from "@/lib/email/resend";
import { requestMemberLink, type LinkRequestStatus } from "@/lib/link/request";
import { findActiveMembersByEmail, issueLinkToken } from "@/lib/link/service";
import { validateRedirect } from "@/lib/safe-redirect";

export type LinkRequestState = {
  status: "idle" | "signed_out" | "not_staff" | LinkRequestStatus;
};

/**
 * Server action behind the /link email form. Server actions get Next's
 * built-in Origin/Host CSRF check, which matters here because every
 * *.sdfwa.org site is same-site with auth (SameSite=Lax alone wouldn't stop
 * a cross-subdomain form post).
 */
export async function requestMemberLinkAction(
  _prev: LinkRequestState,
  formData: FormData,
): Promise<LinkRequestState> {
  const state = await getSessionState();
  if (state.kind === "signed_out") return { status: "signed_out" };
  if (state.kind !== "staff") return { status: "not_staff" };

  const status = await requestMemberLink(
    {
      staffUserId: state.staff.userId,
      staffEmail: state.staff.email,
      alreadyLinked: Boolean(state.staff.linkedMemberId),
      rawEmail: formData.get("email"),
      deviceId: await getOrCreateDeviceId(),
      returnTo: validateRedirect(formData.get("returnTo")?.toString()),
      baseUrl: process.env.BETTER_AUTH_URL ?? "http://localhost:3002",
    },
    {
      findActiveMembersByEmail,
      issueLinkToken,
      sendMagicLink,
      defer: (task) => after(task),
    },
  );
  return { status };
}
