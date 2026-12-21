"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import {
  Button,
  Card,
  CardContent,
  FieldGroup,
  Link as ExternalLink,
  Notification,
} from "@sdwa/components";

import { authClient } from "@/lib/auth-client";
import { BrandLogo } from "@/components/brand-logo";
import type { LinkNeed } from "@/lib/link/rules";

type Mode = "credentials" | "magic_link_pending";

const STAFF_DOMAIN = "@sdfwa.org";
const PROCLASS_LOGIN_URL = "https://reg130.imperisoft.com/sdfwa/Login/Registration.aspx";
const POLL_INTERVAL_MS = 2_000;
const POLL_TIMEOUT_MS = 10 * 60 * 1000;

/**
 * `need` comes from an app that sent someone here for one role (`/login?need=`):
 * `staff` shows only "Continue with Google"; `member` shows only the member
 * form, without switching to Google for @sdfwa.org. Neither shows the ProClass
 * card, since they came here to do something specific.
 */
export function LoginForm({
  redirectTo,
  need = null,
}: {
  redirectTo: string;
  need?: LinkNeed | null;
}) {
  const [identifier, setIdentifier] = useState("");
  const [memberId, setMemberId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [mode, setMode] = useState<Mode>("credentials");
  const [pollToken, setPollToken] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [forceMember, setForceMember] = useState(false);

  const isStaff =
    need === "staff" ||
    (need === null &&
      !forceMember &&
      identifier.trim().toLowerCase().endsWith(STAFF_DOMAIN));

  async function handleMemberSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/sign-in/member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: identifier.trim(),
          memberId: memberId.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.message ?? "Couldn't sign you in. Check your details.");
        return;
      }
      if (data.status === "trusted") {
        window.location.href = redirectTo;
        return;
      }
      if (data.status === "magic_link_pending") {
        setPollToken(data.pollToken);
        setDevUrl(data.devMagicLinkUrl ?? null);
        setSentTo(data.sentTo ?? null);
        setMode("magic_link_pending");
        return;
      }
      setError("Unexpected response from the server.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleClick() {
    setError(null);
    setSubmitting(true);
    try {
      await authClient.signIn.social({
        provider: "google",
        callbackURL: redirectTo,
      });
    } catch {
      setError("Couldn't start the Google sign-in flow.");
      setSubmitting(false);
    }
  }

  return (
    <Card>
      <CardContent className="p-5 sm:p-6">
        {mode === "magic_link_pending" && pollToken ? (
          <PendingState
            sentTo={sentTo}
            pollToken={pollToken}
            devUrl={devUrl}
            onReady={() => (window.location.href = redirectTo)}
            onTimeout={() => {
              setMode("credentials");
              setPollToken(null);
              setDevUrl(null);
              setError("That link expired. Try signing in again.");
            }}
          />
        ) : (
          <form onSubmit={isStaff ? (e) => { e.preventDefault(); handleGoogleClick(); } : handleMemberSubmit}>
            <div className="flex w-full flex-col gap-4 sm:gap-5">
              <div className="flex flex-col items-center gap-2 text-center">
                <BrandLogo className="mb-1 h-16 w-auto sm:mb-3 sm:h-20" />
                <h1 className="text-4xl font-bold sm:mb-2">
                  {need === "staff" ? "Staff sign in" : "Sign in"}
                </h1>
                {need === "staff" && (
                  <p className="text-muted-foreground">
                    That&apos;s for WCoSD staff. Use your {STAFF_DOMAIN} Google
                    account.
                  </p>
                )}
                {need === "member" && (
                  <p className="text-muted-foreground">
                    That needs a WCoSD membership. Use your ProClass username or
                    email and your Member ID.
                  </p>
                )}
              </div>

              {need === null && (
              <>

              <div className="flex flex-col gap-3 rounded-md border bg-muted/40 p-4 text-sm">
                <p className="font-medium">
                  Classes, shop slots, renewals and invoices are in
                  ProClass.
                </p>
                <ExternalLink
                  href={PROCLASS_LOGIN_URL}
                  variant="secondary"
                  className="w-full gap-1"
                >
                  Go to ProClass
                  <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
                </ExternalLink>
              </div>

              <div className="flex items-center gap-3 text-muted-foreground text-xs uppercase tracking-wide">
                <span className="h-px flex-1 bg-border" />
                <span>
                  or sign in to <span className="normal-case">WCoSD</span>
                </span>
                <span className="h-px flex-1 bg-border" />
              </div>
              </>
              )}

              {error && (
                <Notification
                  variant="error"
                  title={error}
                  dismissible
                  onDismiss={() => setError(null)}
                >
                  <p>
                    Still stuck? Email{" "}
                    <a
                      href="mailto:digital-services@sdfwa.org"
                      className="font-medium underline underline-offset-4"
                    >
                      digital-services@sdfwa.org
                    </a>{" "}
                    for help with technical issues, or{" "}
                    <a
                      href="mailto:helpdesk@sdfwa.org"
                      className="font-medium underline underline-offset-4"
                    >
                      helpdesk@sdfwa.org
                    </a>{" "}
                    for help with your login details.
                  </p>
                </Notification>
              )}

              {need !== "staff" && (
              <FieldGroup
                label="ProClass username or email"
                name="identifier"
                type="text"
                value={identifier}
                onChange={(value) => {
                  setIdentifier(value);
                  setForceMember(false);
                }}
                isRequired
                inputProps={{
                  autoComplete: "username",
                  autoCapitalize: "none",
                  spellCheck: false,
                }}
              />
              )}

              {isStaff ? (
                <>
                  <div className="flex w-full flex-col gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      className="w-full"
                      onPress={handleGoogleClick}
                      isDisabled={submitting}
                    >
                      {submitting ? "Redirecting…" : "Continue with Google"}
                    </Button>
                    {need === null && (
                      <p className="text-center text-muted-foreground text-xs">
                        Staff: use your {STAFF_DOMAIN} Google account.
                      </p>
                    )}
                  </div>
                  {need === null && (
                  <button
                    type="button"
                    className="text-muted-foreground text-xs underline-offset-4 hover:underline"
                    onClick={() => setForceMember(true)}
                  >
                    Use a Member ID instead
                  </button>
                  )}
                </>
              ) : (
                <>
                  <FieldGroup
                    label="Member ID"
                    name="memberId"
                    type="password"
                    value={memberId}
                    onChange={(value) => setMemberId(value)}
                    isRequired
                    inputProps={{
                      placeholder: "On your membership card",
                      autoComplete: "off",
                    }}
                  />
                  <div className="flex w-full flex-col gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      isDisabled={submitting}
                    >
                      {submitting ? "Signing in…" : "Sign in"}
                    </Button>
                  </div>
                  <div className="flex flex-col items-center text-muted-foreground">
                    <Link
                      href="/faq"
                      className="underline-offset-4 hover:underline"
                    >
                      Can&apos;t find your Member ID or username?
                    </Link>
                  </div>
                </>
              )}
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

function PendingState({
  sentTo,
  pollToken,
  devUrl,
  onReady,
  onTimeout,
}: {
  sentTo: string | null;
  pollToken: string;
  devUrl: string | null;
  onReady: () => void;
  onTimeout: () => void;
}) {
  const startedAt = useRef(Date.now());
  const [status, setStatus] = useState<"pending" | "ready" | "expired">("pending");

  useEffect(() => {
    let cancelled = false;
    async function tick() {
      if (cancelled) return;
      if (Date.now() - startedAt.current > POLL_TIMEOUT_MS) {
        onTimeout();
        return;
      }
      try {
        const res = await fetch("/api/auth/magic-link/poll", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ pollToken }),
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (data.status === "ready") {
          setStatus("ready");
          onReady();
          return;
        }
        if (data.status === "expired") {
          setStatus("expired");
          onTimeout();
          return;
        }
      } catch {
        // ignore one-off network blips and keep polling
      }
      setTimeout(tick, POLL_INTERVAL_MS);
    }
    tick();
    return () => {
      cancelled = true;
    };
  }, [pollToken, onReady, onTimeout]);

  return (
    <div className="flex w-full flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <h1 className="text-2xl font-bold">Check your email</h1>
        <p className="text-muted-foreground text-sm">
          We sent a confirmation link to{" "}
          {sentTo ? <strong>{sentTo}</strong> : "the email on your account"}.
          Click the link to finish signing in — this tab will continue
          automatically.
        </p>
        <p className="text-muted-foreground text-xs">
          {status === "ready"
            ? "Signed in. Redirecting…"
            : "Waiting for confirmation…"}
        </p>
      </div>
      {devUrl && (
        <div className="rounded border border-yellow-400 bg-yellow-50 p-3 text-xs">
          <p className="font-semibold text-yellow-900">
            DEV ONLY — would normally be emailed
          </p>
          <a
            className="break-all text-yellow-900 underline"
            href={devUrl}
            target="_blank"
            rel="noreferrer"
          >
            {devUrl}
          </a>
        </div>
      )}
    </div>
  );
}
