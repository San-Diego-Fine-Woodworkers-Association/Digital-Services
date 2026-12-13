import {
  Body,
  Container,
  Head,
  Heading,
  Html,
  Link,
  Preview,
  Text,
} from "@react-email/components";

/**
 * - `sign_in`: a member confirming a new browser (the original use).
 * - `member_link`: a signed-in staff user (@sdfwa.org) asked to link this
 *   member record to their staff account. Clicking only links; it never signs
 *   anyone in as the member.
 */
export type MagicLinkPurpose = "sign_in" | "member_link";

type Props = {
  url: string;
  firstName: string | null;
  purpose?: MagicLinkPurpose;
  /** The requesting staff account; required for `member_link`. */
  staffEmail?: string | null;
};

export function magicLinkSubject(purpose: MagicLinkPurpose = "sign_in"): string {
  return purpose === "member_link"
    ? "Confirm linking your SDFWA member record to your staff account"
    : "Confirm this device to sign in to SDFWA";
}

export function MagicLinkEmail({
  url,
  firstName,
  purpose = "sign_in",
  staffEmail,
}: Props) {
  const greeting = firstName ? `Hi ${firstName},` : "Hi,";
  const isLink = purpose === "member_link";
  return (
    <Html>
      <Head />
      <Preview>
        {isLink
          ? "Confirm linking your member record to your SDFWA staff account"
          : "Confirm this device to sign in to SDFWA"}
      </Preview>
      <Body style={{ fontFamily: "system-ui, sans-serif", padding: "24px" }}>
        <Container style={{ maxWidth: 480 }}>
          <Heading style={{ fontSize: 20 }}>
            {isLink ? "Link your member record" : "Sign in to SDFWA"}
          </Heading>
          <Text>{greeting}</Text>
          {isLink ? (
            <Text>
              Someone signed in as <strong>{staffEmail ?? "an SDFWA staff account"}</strong>{" "}
              asked to link this SDFWA member record to that staff account. If
              that was you, open the link below in the browser where you&apos;re
              signed in with that staff account. This link expires in 15
              minutes and can only be used once.
            </Text>
          ) : (
            <Text>
              You&apos;re signing in from a new browser. Click the link below to
              confirm this device. This link expires in 15 minutes and can only
              be used once.
            </Text>
          )}
          <Text>
            <Link href={url}>{url}</Link>
          </Text>
          <Text style={{ color: "#666", fontSize: 12 }}>
            {isLink
              ? "If you didn't request this, you can safely ignore this email — nothing will be linked."
              : "If you didn't request this, you can safely ignore this email."}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}

export default MagicLinkEmail;
