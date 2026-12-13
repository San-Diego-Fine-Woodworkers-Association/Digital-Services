"use client";

import { useActionState } from "react";

import { Button, FieldGroup, Notification } from "@sdwa/components";

import { requestMemberLinkAction, type LinkRequestState } from "./actions";

const MESSAGES: Record<
  Exclude<LinkRequestState["status"], "idle">,
  { variant: "success" | "error" | "info"; text: string }
> = {
  // Identical for member and non-member emails, by design.
  sent: {
    variant: "info",
    text: "If that's a member email, a link is on its way. Open it in this browser, while you're still signed in with this staff account. It expires in 15 minutes.",
  },
  invalid_email: { variant: "error", text: "Enter an email address." },
  rate_limited: {
    variant: "error",
    text: "Too many link requests. Try again in an hour.",
  },
  already_linked: {
    variant: "info",
    text: "Your staff account is already linked. Reload the page.",
  },
  signed_out: { variant: "error", text: "Your session ended. Sign in again." },
  not_staff: {
    variant: "error",
    text: "Linking is only for SDFWA staff (@sdfwa.org) accounts.",
  },
};

export function LinkRequestForm({ returnTo }: { returnTo: string | null }) {
  const [state, formAction, pending] = useActionState(
    requestMemberLinkAction,
    { status: "idle" } satisfies LinkRequestState,
  );
  const message = state.status === "idle" ? null : MESSAGES[state.status];

  return (
    <form action={formAction} className="flex w-full flex-col gap-4">
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      {message && <Notification variant={message.variant} title={message.text} />}
      <FieldGroup
        label="Your member email"
        name="email"
        type="email"
        isRequired
        inputProps={{
          placeholder: "The email on your ProClass member record",
          autoComplete: "email",
          autoCapitalize: "none",
          spellCheck: false,
        }}
      />
      <Button type="submit" variant="primary" className="w-full" isDisabled={pending}>
        {pending ? "Sending…" : "Email me a link"}
      </Button>
    </form>
  );
}
