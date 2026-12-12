import { checkLimit } from "@/lib/auth/rate-limit";
import type { sendMagicLink } from "@/lib/email/resend";
import { log } from "@/lib/observability";

import {
  LINK_RATE_PER_EMAIL,
  LINK_RATE_PER_STAFF,
  buildLinkConfirmUrl,
  isPlausibleEmail,
  normalizeEmail,
} from "./rules";
import type { findActiveMembersByEmail, issueLinkToken } from "./service";

/**
 * What the requester is told. Note there is no "not a member" state: a real
 * member email and anything else both yield `sent`.
 */
export type LinkRequestStatus =
  | "sent"
  | "rate_limited"
  | "invalid_email"
  | "already_linked";

export type Defer = (task: () => Promise<void>) => void;

/** Side-effecting collaborators, injected so the flow is testable without a DB. */
export type LinkRequestDeps = {
  findActiveMembersByEmail: typeof findActiveMembersByEmail;
  issueLinkToken: typeof issueLinkToken;
  sendMagicLink: typeof sendMagicLink;
  /** Next's `after()` in production: runs the task after the response. */
  defer: Defer;
};

/**
 * Handle "link me to the member with this email" for a signed-in staff user.
 *
 * Anti-enumeration: the member lookup, token issue and email send all run in
 * `defer` (Next's `after()` in production), i.e. after the response is
 * produced, so neither the response body nor its timing depends on whether
 * the email belongs to a member. The per-email limit is silent for the same
 * reason. Only the per-staff limit and the email *shape* check are visible,
 * and neither depends on member data.
 */
export async function requestMemberLink(input: {
  staffUserId: string;
  staffEmail: string;
  alreadyLinked: boolean;
  rawEmail: unknown;
  deviceId: string;
  returnTo: string | null;
  baseUrl: string;
}, deps: LinkRequestDeps): Promise<LinkRequestStatus> {
  const { findActiveMembersByEmail, issueLinkToken, sendMagicLink, defer } = deps;
  if (input.alreadyLinked) return "already_linked";

  const email = normalizeEmail(input.rawEmail);
  if (!isPlausibleEmail(email)) return "invalid_email";

  const staffLimit = checkLimit(
    `link:staff:${input.staffUserId}`,
    LINK_RATE_PER_STAFF.max,
    LINK_RATE_PER_STAFF.windowMs,
  );
  if (!staffLimit.ok) return "rate_limited";

  defer(async () => {
    try {
      const emailLimit = checkLimit(
        `link:email:${email}`,
        LINK_RATE_PER_EMAIL.max,
        LINK_RATE_PER_EMAIL.windowMs,
      );
      if (!emailLimit.ok) {
        log("warn", "member_link_email_rate_limited", {
          staffUserId: input.staffUserId,
        });
        return;
      }
      const members = await findActiveMembersByEmail(email);
      for (const m of members) {
        const { token } = await issueLinkToken({
          staffUserId: input.staffUserId,
          memberId: m.memberId,
          deviceId: input.deviceId,
        });
        await sendMagicLink({
          to: m.email,
          url: buildLinkConfirmUrl(input.baseUrl, token, input.returnTo),
          firstName: m.firstName ?? null,
          purpose: "member_link",
          staffEmail: input.staffEmail,
        });
      }
      log("info", "member_link_requested", {
        staffUserId: input.staffUserId,
        emailsSent: members.length,
      });
    } catch (err) {
      log("error", "member_link_request_failed", {
        staffUserId: input.staffUserId,
        err: err instanceof Error ? err.message : String(err),
      });
    }
  });

  return "sent";
}
