import { render } from "@react-email/render";
import { Resend } from "resend";

import {
  MagicLinkEmail,
  magicLinkSubject,
  type MagicLinkPurpose,
} from "@/emails/magic-link";

type SendMagicLinkArgs = {
  to: string;
  url: string;
  firstName: string | null;
  /** Defaults to `sign_in`. `member_link` is the staff→member linking email. */
  purpose?: MagicLinkPurpose;
  /** Requesting staff account, shown in `member_link` emails. */
  staffEmail?: string | null;
};

/**
 * Sends the magic-link confirmation email. In dev (no RESEND_API_KEY),
 * logs the URL to the server console instead — keeps the free tier untouched.
 */
export async function sendMagicLink({
  to,
  url,
  firstName,
  purpose = "sign_in",
  staffEmail = null,
}: SendMagicLinkArgs): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.log(`[magic-link:${purpose}] (no RESEND_API_KEY) for ${to}: ${url}`);
    return;
  }
  const from = process.env.EMAIL_FROM ?? "no-reply@auth.sdfwa.org";
  const resend = new Resend(apiKey);
  const html = await render(
    MagicLinkEmail({ url, firstName, purpose, staffEmail }),
  );
  const result = await resend.emails.send({
    from,
    to,
    subject: magicLinkSubject(purpose),
    html,
  });
  if (result.error) {
    throw new Error(`Resend send failed: ${result.error.message}`);
  }
}

const SYNC_ERROR_RECIPIENT = "digital-services@sdfwa.org";

type SendSyncErrorEmailArgs = {
  syncName: string;
  errorMessage: string;
};

export async function sendSyncErrorEmail({
  syncName,
  errorMessage,
}: SendSyncErrorEmailArgs): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  const subject = `${syncName} failed`;
  const text = `${syncName} failed with:\n\n${errorMessage}`;
  if (!apiKey) {
    console.log(`[sync-error] (no RESEND_API_KEY) ${subject}: ${text}`);
    return;
  }
  const from = process.env.EMAIL_FROM ?? "no-reply@auth.sdfwa.org";
  const resend = new Resend(apiKey);
  const result = await resend.emails.send({
    from,
    to: SYNC_ERROR_RECIPIENT,
    subject,
    text,
  });
  if (result.error) {
    throw new Error(`Resend send failed: ${result.error.message}`);
  }
}
