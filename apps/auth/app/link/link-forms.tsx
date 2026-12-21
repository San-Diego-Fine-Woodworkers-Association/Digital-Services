"use client";

import { useActionState, useState } from "react";

import { Button, FieldGroup, Notification } from "@sdwa/components";

import { authClient } from "@/lib/auth-client";
import { LINK_RESULTS } from "@/lib/link/rules";

import { linkMemberAction, startStaffLinkAction, type LinkMemberState } from "./actions";

const FORM_MESSAGES: Record<string, string> = {
  missing_fields: "Enter the email and Member ID on your member record.",
  signed_out: "Your session ended. Sign in again.",
  not_staff: "Sign in with your staff account first.",
};

/** Staff → member: email + Member ID, checked like member sign-in. */
export function LinkMemberForm({ returnTo }: { returnTo: string | null }) {
  const [state, formAction, pending] = useActionState(linkMemberAction, {
    result: null,
  } satisfies LinkMemberState);
  if (state.result === "email_sent") {
    return (
      <div className="flex w-full flex-col gap-3">
        <Notification variant="info" title={`Check ${state.sentTo || "the member's email"}`}>
          This browser hasn&apos;t been used with that membership before, so we
          emailed a confirmation link to the address on the member record. Open
          it in this browser, still signed in with your staff account. It
          expires in 15 minutes.
        </Notification>
      </div>
    );
  }

  const message =
    state.result === null
      ? null
      : state.result in LINK_RESULTS
        ? LINK_RESULTS[state.result as keyof typeof LINK_RESULTS].text
        : FORM_MESSAGES[state.result];

  return (
    <form action={formAction} className="flex w-full flex-col gap-4">
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      {message && <Notification variant="error" title={message} />}
      <FieldGroup
        label="Member email"
        name="email"
        type="email"
        isRequired
        inputProps={{
          autoComplete: "email",
          autoCapitalize: "none",
          spellCheck: false,
        }}
      />
      <FieldGroup
        label="Member ID"
        name="memberId"
        isRequired
        inputProps={{
          placeholder: "On your membership card",
          autoComplete: "off",
          inputMode: "numeric",
        }}
      />
      <Button type="submit" variant="primary" className="w-full" isDisabled={pending}>
        {pending ? "Linking…" : "Link my member record"}
      </Button>
    </form>
  );
}

/** Member → staff: sign in with Google; /link/complete finishes the link. */
export function LinkStaffButton({
  returnTo,
  need,
  label = "Continue with Google",
}: {
  returnTo: string | null;
  need: string | null;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    setPending(true);
    setError(null);
    try {
      const started = await startStaffLinkAction(returnTo, need);
      if (!started.ok) {
        setError(
          started.reason === "signed_out"
            ? "Your session ended. Sign in again."
            : "Sign in as a member first.",
        );
        setPending(false);
        return;
      }
      await authClient.signIn.social({
        provider: "google",
        callbackURL: started.callbackURL,
        errorCallbackURL: started.errorCallbackURL,
      });
    } catch {
      setError("Couldn't start the Google sign-in. Try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-3">
      {error && <Notification variant="error" title={error} />}
      <Button variant="primary" className="w-full" onPress={start} isDisabled={pending}>
        {pending ? "Redirecting…" : label}
      </Button>
    </div>
  );
}
