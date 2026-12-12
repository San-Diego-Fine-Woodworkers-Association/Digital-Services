# Integrating a consumer app

A "consumer app" is anything inside the monorepo (or any service deployed
under `*.sdfwa.org`) that needs to know who the signed-in user is. Examples:
`diw`, `shop-ops`, the WordPress site (eventually).

The package `@sdfwa/auth-client` is the supported way in.

## Add the dependency

```jsonc
// apps/<your-app>/package.json
{
  "dependencies": {
    "@sdfwa/auth-client": "workspace:*"
  }
}
```

Then `bun install` at the repo root.

## Configure env

You need two server-side env vars: one for the auth app (so the consumer
knows where to send the user / fetch sessions) and one for the consumer
app's own origin (so it can build absolute `redirect=` URLs back to itself
after sign-in).

```ini
# apps/<your-app>/.env
AUTH_BASE_URL=http://localhost:3002    # auth app
APP_BASE_URL=http://localhost:3000     # this app's own origin
```

In production these become `https://auth.sdfwa.org` and (e.g.)
`https://diw.sdfwa.org`. Add both to the app's `turbo.json` `build.env`
so cache keys invalidate on change.

> **Why no `NEXT_PUBLIC_*`?** Those would be inlined into the client bundle
> at build time, which couples one Docker image to one set of URLs and
> double-declares every value. Instead, read these on the server and pass
> them down — see [Wire the client hooks](#wire-the-client-hooks) and the
> sign-in/out sections below.

If the consumer also calls the service-to-service endpoints
(`/api/user/[memberId]`, `/api/users/search`), add `AUTH_SERVICE_TOKEN` as
well — see [Server-to-server lookups](#server-to-server-lookups-no-user-context).

## Server-side: read the session

```ts
import { cookies } from "next/headers";
import { getServerSession, getCurrentUser } from "@sdfwa/auth-client/server";

export default async function Page() {
  const cookieHeader = (await cookies())
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const session = await getServerSession(cookieHeader);
  const user = session ? await getCurrentUser(cookieHeader) : null;

  if (!session) return <SignInPrompt />;
  return <YourPage user={user} />;
}
```

Both helpers forward the browser's cookies to the auth app, which validates
the session and (for `getCurrentUser`) returns the joined `proclass_users`
or `staff` row.

Helpers that throw:

```ts
import { requireAuthenticated, requireClaim } from "@sdfwa/auth-client/server";

await requireAuthenticated(cookieHeader);          // any signed-in user
await requireClaim(cookieHeader, "member");         // holds an Active tier (paying)
await requireClaim(cookieHeader, ["member", "staff"]);  // members OR staff
await requireClaim(cookieHeader, "tier:gold");      // specific tier
```

`requireAuthenticated` throws `"Unauthorized"` when signed out; `requireClaim`
throws `"Unauthorized"` when signed out and `"Forbidden"` when signed in without
a matching claim.

> **Authentication ≠ entitlement.** Being signed in does not imply the `member`
> claim. The `member` claim means "holds an Active ProClass tier" — i.e. paying
> — and in production that's a *minority* of signed-in ProClass contacts (most
> have no tier). Use `requireAuthenticated` for "is this a known person"
> (e.g. to show a renew/upsell prompt); use `requireClaim("member")` for "is
> this a paying member." Never re-derive entitlement from the raw `membership`
> string.

## Gating on membership tier

The auth app normalizes ProClass' messy free-text `MembershipType`
(`"Bronze"`, `"Shop - Gold Current"`, `"Shop - Silver Grandfather"`, …) into a
`tier:<level>` claim, where level is one of `bronze | silver | gold | lifetime`.
Gate on claims, not on the raw string:

```ts
import { hasAnyClaim, hasAnyTier, isMember, isStaff, getTier } from "@sdfwa/auth-client";

const claims = session?.user.claims ?? [];

isMember(claims);                       // any paid tier
isStaff(claims);                        // signed in with an @sdfwa.org account
hasAnyTier(claims, ["gold", "silver"]); // these tiers
hasAnyClaim(claims, ["member", "staff"]);     // members OR staff

// the typed level, for display / "which tier" (not gating)
const tier = getTier(claims); // "gold" | ... | null
```

To populate a checkbox-style rule editor with the live tiers (and the raw
ProClass strings behind each, for diagnostics), use
`GET /api/memberships/tiers` — see
[Server-to-server lookups](#server-to-server-lookups-no-user-context).

Decide deliberately what a **null-tier** member may reach: they hold no `tier:*`
or `member` claim, so every tier check above fails for them. A "known members"
area that should admit any signed-in person uses `requireAuthenticated`; a
paid-only area uses `requireClaim("member")`.

### The `staff` claim (formerly `volunteer`)

People who sign in with an `@sdfwa.org` Google account carry the `"staff"`
claim. Until the follow-up release that removes it, the auth app also emits
the deprecated `"volunteer"` claim (and the deprecated `volunteer` field on
`/api/user`, identical to `staff`). Gate with `isStaff(claims)` or
`hasClaim(claims, "staff")` — the SDK accepts either claim name during the
transition — and never with `"volunteer"`, which is about to mean something
else in the volunteer-coordination app.

## Staff who are also members (`linkedMemberId`)

A staff (@sdfwa.org) login and the same person's member login are separate
identities: a staff session has `memberId: null` and no `member`/tier claims.
If a staff-only feature needs to know **which member** the staff user is (e.g.
volunteer-coordination supervisors), use the link instead:

```ts
import { redirect } from "next/navigation";
import { requireLinkedMember } from "@sdfwa/auth-client/server";

// Server Component / server action
const memberId = await requireLinkedMember(cookieHeader, {
  returnTo: `${process.env.APP_BASE_URL}/supervise`, // absolute, on your app
  redirect, // unlinked staff → auth's /link, then back to returnTo
});
```

`requireLinkedMember` throws `"Unauthorized"` when signed out and
`"Forbidden"` when the session isn't staff (member logins should use
`session.user.memberId`). Without a `redirect` function it throws a
`LinkRequiredError` whose `.url` is the `/link` URL.

Pure helpers (middleware / client safe):

```ts
import { getLinkedMemberId, linkUrl } from "@sdfwa/auth-client";

const linked = getLinkedMemberId(session); // string | null
const href = linkUrl(`${appBaseUrl}/supervise`, { authBaseUrl }); // auth /link?returnTo=…
```

For the member's details, `getCurrentUser()` returns them under
`linkedMember` (never under `member`). Check `linkedMember.active` if lapsed
ProClass contacts shouldn't get in.

Notes:

- The link is proven by the member magic-link email (or set by a Digital
  Services admin at `/admin/links`); apps never see member emails or a member
  list through it.
- Don't treat `linkedMemberId` as a member login: don't give a staff user
  member-only access because they're linked. Gate on claims as usual.
- Local JWT verification: `linkedMemberId` is in the JWT payload; a token
  minted before the user linked carries `null` until the next
  `/api/auth/jwt-refresh` (≤15 min). Cookie-forwarding helpers see changes
  immediately.

## Gating on Workspace groups

Staff carry a `groups: string[]` array of bare `@sdfwa.org` Google Group
names (the `@sdfwa.org` suffix is stripped — see `docs/workspace-groups.md`).
Use `requireGroup` for server-side route protection:

```ts
import { requireGroup } from "@sdfwa/auth-client/server";

await requireGroup(cookieHeader, "digital-services");
// or any-of:
await requireGroup(cookieHeader, ["digital-services", "shop-managers"]);
```

For middleware or client-side checks (no fetch), use the pure predicates from
the main entry point:

```ts
import { hasGroup, hasAnyGroup, hasAllGroups } from "@sdfwa/auth-client";

if (!hasGroup(session.user.groups, "digital-services")) return null;
```

All predicates are default-closed: empty `userGroups` or empty
`allowed`/`required` returns false. Comparisons are case-sensitive — compare
against lowercase constants. The canonical admin group for digital services
work (used by diw's admin pages and the auth app's own `/admin/links`)
is `"digital-services"`. For the Workspace admin setup, see
`docs/workspace-groups.md` in the auth app.

## Client-side: hooks

### Wire the client hooks

The `useSession` / `useUser` hooks need to know the auth app's base URL at
request time. Supply it via `AuthBaseUrlProvider` from a root-level Server
Component, sourcing the value from your server-side `AUTH_BASE_URL` env:

```tsx
// app/providers.tsx — "use client" wrapper for everything below
"use client";
import { AuthBaseUrlProvider } from "@sdfwa/auth-client/client";

export function Providers({
  authBaseUrl,
  children,
}: {
  authBaseUrl: string;
  children: React.ReactNode;
}) {
  return (
    <AuthBaseUrlProvider value={authBaseUrl}>
      {children}
    </AuthBaseUrlProvider>
  );
}

// app/layout.tsx — Server Component reads env, passes value in
import { Providers } from "@/components/providers";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        <Providers authBaseUrl={process.env.AUTH_BASE_URL!}>
          {children}
        </Providers>
      </body>
    </html>
  );
}
```

### Use the hooks

```tsx
"use client";
import { useSession, useUser } from "@sdfwa/auth-client/client";

export function NavUser() {
  const session = useSession();
  if (session.status === "loading") return null;
  if (session.status === "unauthenticated") return <SignInLink />;
  return <span>{session.data.user.email}</span>;
}
```

Both hooks `fetch` with `credentials: "include"` so the browser sends the
`.sdfwa.org` cookie. The auth app's CORS middleware allows any subdomain.

If no `AuthBaseUrlProvider` wraps the tree, the hooks fall back to
`process.env.NEXT_PUBLIC_AUTH_BASE_URL` (if you defined one at build time)
and finally to `https://auth.sdfwa.org`. The Provider is the recommended
path because it's runtime-resolved.

## (Future) Local JWT verification

When you need to authorize lots of server-side requests without round-tripping
to the auth app, mint a JWT once and verify locally:

```ts
import { verifyJwt } from "@sdfwa/auth-client";

const payload = await verifyJwt(token, { authBaseUrl: process.env.AUTH_BASE_URL });
// { sub, email, memberId, membership, claims, groups, linkedMemberId, exp, iss, aud }
// Use payloadToSessionUser(payload) to get the same SessionUser shape as /api/session.
```

`verifyJwt` fetches and caches the JWKS for one hour. To get a token in the
first place, the consumer app calls `POST /api/auth/jwt-refresh` with the
session cookie. This path is implemented but currently optional — the
cookie-forwarding helpers above are fine for SSR.

## Sign-in entry point

Send unauthenticated users to `https://auth.sdfwa.org/login?redirect=<encoded>`.
The auth app validates the `redirect` param: it must be a URL whose host is
`sdfwa.org`, ends in `.sdfwa.org`, or is `localhost`.

**Use an absolute URL.** A relative path like `/fair-registration` *will*
pass validation, but the auth app resolves it against its own origin, so the
user lands on `auth.sdfwa.org/fair-registration` after sign-in instead of
your app. Build the redirect using your own `APP_BASE_URL`:

```ts
// Server Component or server action
const redirectTo = `${process.env.APP_BASE_URL}/fair-registration`;
redirect(
  `${process.env.AUTH_BASE_URL}/login?redirect=${encodeURIComponent(redirectTo)}`,
);
```

For client components that need these URLs, the recommended pattern is a
runtime-config Provider: read env once in your root layout (Server
Component), drop the values into a React context, and consume from any
descendant client component via a `useAppConfig()` (or similarly-named)
hook. See `apps/diw/lib/app-config.tsx` for the reference shape. This
avoids both prop-drilling and `NEXT_PUBLIC_*` baking, and gives you one
home for any future runtime config (feature flags, observability keys, etc).
For the "return to current page" case, prefer
`window.location.origin + window.location.pathname` at click time, falling
back to `useAppConfig().appBaseUrl` for SSR.

If you omit `redirect` entirely, users land on `POST_LOGIN_DEFAULT_REDIRECT`
(in prod, `https://www.sdfwa.org`).

## Sign-out

There are two ways to sign a user out. Prefer the first.

### Recommended: link to `/logout` (plain GET)

Send users to `https://auth.sdfwa.org/logout?redirect=<encoded>`. This mirrors
the `/login` entry point: a plain navigation — no `fetch`, no CORS, no client
JS. The auth app clears the session cookie server-side (with the correct
cross-subdomain attributes) and redirects to the validated `redirect`.

```html
<!-- WordPress Elementor button, any plain link -->
<a href="https://auth.sdfwa.org/logout?redirect=https://www.sdfwa.org/">
  Log out
</a>
```

The `redirect` param uses the same open-redirect guard as `/login` (must be a
relative path or a `sdfwa.org` / `*.sdfwa.org` / `localhost` URL). As with
sign-in, **use an absolute URL** so the user lands back on your app rather than
on `auth.sdfwa.org`. If `redirect` is omitted, users land on
`POST_LOGIN_DEFAULT_REDIRECT` (in prod, `https://www.sdfwa.org`).

Note: like Better-Auth's `signOut`, this clears the **session** cookie but
leaves the **device** cookie intact, so a returning user on a trusted device
may skip straight back through login.

### Alternative: in-page POST

When you want to sign out without navigating away (e.g. an avatar menu in a
React app), POST to `https://auth.sdfwa.org/api/auth/sign-out` with
`Content-Type: application/json`. Don't form-POST — Better-Auth rejects
that. Pass the auth base URL down as a prop from a server parent rather
than reading `process.env` in the browser:

```ts
// client component, receives `authBaseUrl` from server-rendered parent
await fetch(`${authBaseUrl}/api/auth/sign-out`, {
  method: "POST",
  credentials: "include",
  headers: { "Content-Type": "application/json" },
  body: "{}",
});
```

**Follow it with a hard navigation, not `router.push`/`router.refresh`.**
The `useSession` / `useUser` hooks only fetch on mount, so a client-side
navigation will keep the stale `authenticated` state until something forces
a remount — the UI will look signed-in even though the cookie is gone:

```ts
await fetch(/* sign-out as above */);
window.location.assign("/"); // or wherever your signed-out landing is
```

A `router.refresh()` re-runs server components so the SSR-rendered shell
flips to signed-out, but any client component reading `useSession()` retains
the stale data. The hard nav is the standard sign-out UX anyway.

## Server-to-server lookups (no user context)

Two service-token-protected endpoints are available for admin tools and
background jobs that need member data without a browser session.

**Point lookup** — when you already have a memberId (e.g. the result of an
admin picking a member, or a job hydrating ProClass-derived data):

```ts
const res = await fetch(`${process.env.AUTH_BASE_URL}/api/user/${memberId}`, {
  headers: { Authorization: `Bearer ${process.env.AUTH_SERVICE_TOKEN}` },
  cache: "no-store",
});
// 200 → full proclass_users row, 404 → not found
```

**Search** — for "find a member" pickers. Matches active `proclass_users` by
first name, last name, full name, member ID prefix, or email substring
(case-insensitive); returns up to 20 results:

```ts
const res = await fetch(
  `${process.env.AUTH_BASE_URL}/api/users/search?q=${encodeURIComponent(query)}`,
  {
    headers: { Authorization: `Bearer ${process.env.AUTH_SERVICE_TOKEN}` },
    cache: "no-store",
  },
);
const { results } = await res.json();
// results: { memberId, name, email, membership }[]
```

**Membership tiers** — for access-rule editors that list the normalized tiers
(Gold/Silver/Bronze/Lifetime) as choices, with the raw ProClass strings behind
each for diagnostics:

```ts
const res = await fetch(`${process.env.AUTH_BASE_URL}/api/memberships/tiers`, {
  headers: { Authorization: `Bearer ${process.env.AUTH_SERVICE_TOKEN}` },
  cache: "no-store",
});
const { tiers, unmapped } = await res.json();
// tiers: { tier, count, rawTypes: { membership, count }[] }[]  (busiest first)
// unmapped: { membership, count }[]  — active types matching no known tier
```

Provision the token by setting `SERVICE_TOKEN` in the auth app's prod env,
then distribute the same value to every backend caller as
`AUTH_SERVICE_TOKEN`. Browsers should **not** have this token — neither
endpoint sets CORS headers, and the token bypasses session checks entirely.
Always call these from `"use server"` actions or route handlers, never from
client code.

## Reference implementation

The smallest, most realistic example is diw's auth wrapper at
`apps/diw/lib/auth/session.ts` — a thin helper that bundles the
cookie-forwarding boilerplate plus a `loginUrl()` builder for absolute
redirects. The pages that consume it (`apps/diw/app/fair-registration/*` for
member flows; `apps/diw/app/fair-registration/admin/*` for group-gated
admin) show the full pattern end-to-end, including the admin
"Register a Member" search powered by `/api/users/search`.

For just inspecting the session shape, the auth app's own
`apps/auth/app/whoami/page.tsx` is the simplest demo.
