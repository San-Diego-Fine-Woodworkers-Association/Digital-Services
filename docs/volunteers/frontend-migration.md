# Volunteer app front-end migration guide

Dec 14, 2026 · @Isaac Smith

## Purpose

The volunteer app moves from the Django prototype ([pauld0001/sdfwa-volunteers](https://github.com/pauld0001/sdfwa-volunteers)) to a Next.js app inside the Digital Services monorepo, built the way the Design in Wood (DIW) app is built and on the shared `@sdfwa/ui` components.

- **Audience:** Paul and his coding agent. Give the agent this doc and the [data architecture handoff](https://claude.ai/artifact/1UeM3ByCnthhCHDAvXwrCT) before it writes code.
- **This doc covers** how the app is structured, coded, styled and shipped. **The handoff covers** what data lives where; where the two disagree, the handoff wins on data.
- **Approach:** rebuild feature by feature, not a line-by-line translation. The Django app keeps running as the working reference until the new app replaces it.
- **Repo:** `San-Diego-Fine-Woodworkers-Association/Digital-Services`.

## Where the app lives

Create the app at `apps/volunteers` (name to confirm) by copying the shape of `apps/diw`, not by running a fresh `create-next-app`. The deploy workflow picks up any app under `apps/` with a `drizzle.config.ts` and builds it with the shared `Dockerfile.app.db.prod`, which runs migrations on start.

```text
apps/volunteers/
├── app/                     # routes: page.tsx (server) + *-client.tsx (interactive parts)
│   ├── layout.tsx           # AppLayout from @sdfwa/ui, header, providers
│   ├── roles/               # public: open roles, role detail
│   ├── me/                  # signed-in member: my roles, hours, skills
│   └── admin/               # staff: board, reports, approvals
├── components/              # app-specific components (organisms and up)
├── hooks/
├── lib/
│   ├── actions/             # "use server" mutations, one file per area
│   ├── queries/             # cached reads ("use cache" + cacheTag)
│   ├── auth/session.ts      # copy of DIW's: getSession, loginUrl, requireAdmin
│   ├── db.ts                # drizzle client + table exports
│   ├── db/schema.ts         # tables from the data handoff
│   └── <domain>.ts          # ported logic: grouping, hours, skills, scramble
├── drizzle/                 # generated migrations (commit them)
├── __tests__/               # bun test
├── proxy.ts                 # route gate for /admin and /me
├── drizzle.config.ts
├── next.config.mjs          # transpilePackages @sdfwa/ui, output standalone, cacheComponents
├── turbo.json               # build-time env vars
└── package.json             # version bumped on every release
```

## Coding practices from Design in Wood

Read these DIW files before writing the matching piece of the volunteer app, and copy the pattern.

| Practice | What to do | Read in `apps/diw` |
| --- | --- | --- |
| Server pages, client islands | `page.tsx` is a server component that loads data and renders one `*-client.tsx` for the interactive part. Wrap the loading part in `<Suspense>` with a `Skeleton` fallback. | `app/fair-registration/page.tsx`, `fair-registration-client.tsx` |
| Reads | Put reads in `lib/queries`, marked `"use cache"` with a `cacheTag` and `cacheLife`. | `lib/queries/admin.ts` |
| Writes | Put mutations in `lib/actions` as `"use server"` functions. Check the session first, return `{ success, error }` rather than throwing at the UI, and call `updateTag` for every cache the write touches. | `lib/actions/registration.ts`, `lib/actions/admin.ts` |
| Validation | Validate every action's input with zod before touching the database. | `lib/actions/*` |
| Database | One drizzle client in `lib/db.ts`, schema in `lib/db/schema.ts`, migrations generated with `bun run db:generate` and committed. Never edit a migration that has shipped. | `lib/db.ts`, `drizzle/` |
| Time zones | Keep all time-zone handling in one module and always show San Diego time. DIW stores slot times as San Diego wall-clock values and converts only in that module; hours worked are plain dates, so use date columns. | `lib/fair-time.ts` |
| Config | Build-time env vars listed in `turbo.json`; `next.config.mjs` transpiles `@sdfwa/ui`, uses `output: "standalone"` and `cacheComponents`. | `turbo.json`, `next.config.mjs` |
| Tests | `bun test` in `__tests__/`, starting with pure logic. | `__tests__/fair-time.test.ts` |

One place not to copy DIW: its `registrations` table stores each volunteer's name and email. The volunteer app stores only `member_id` and looks people up through auth, per the data handoff.

## Components: use @sdfwa/ui, and contribute back

Build every screen from `@sdfwa/ui` (`packages/ui`), imported as `@sdfwa/ui/components/<name>`, with the shared stylesheet `@sdfwa/ui/globals.css` and the shared `AppLayout`. Don't use `@sdwa/components` from the Design-System repo yet; it's being reworked separately.

When a component is missing, where it goes depends on how general it is:

| Kind | Examples | Where it goes |
| --- | --- | --- |
| Atoms | Button, Input, Checkbox, Badge, Select, Textarea | `packages/ui` |
| General molecules | Notification, Field, Date picker, a search box with a clear button | `packages/ui` |
| App-specific molecules | A role card, an hours row | The app's `components/` |
| Organisms and above | The supervisor board, the org chart, the hours approval table, page layouts | The app's `components/` or `app/` |

The test for `packages/ui`: would DIW, shop-ops or auth use it as is, with no volunteer-app words or data shapes in its props? If not, it stays in the app.

### How DIW did it (git history)

- **New shadcn atoms went straight into `packages/ui`.** When DIW needed a members table, `Checkbox` and `Table` were added there, not in the app (commit `24c089f`, "Add checkbox and table for members listing").
- **A reusable molecule was extracted in the same change that first needed it.** The login error banner became `Notification` in `packages/ui`: `cva` variants for success, warning and error, `lucide-react` icons, the shared `cn` helper, and doc comments on every prop (commit `bce2c60`).
- **App layouts stayed in the app.** DIW's header nav, mobile bottom nav and confirm dialog live in `apps/diw/components`; the same change made only small tweaks to the shared `Button` and `AppLayout` (commit `708a419`).
- **Shared bugs were fixed at the source.** The iOS time-input overlap was fixed in `packages/ui/.../input.tsx`, not patched in DIW (commit `8531743`).

### Adding or changing a shared component

1. **Add shadcn components from `packages/ui`.** Its `components.json` points the shadcn CLI at the right folders (`radix-nova` style, lucide icons). Run it there, not in the app.
2. **Follow `notification.tsx`.** Use `cva` for variants, `cn` for class merging, theme tokens rather than hard-coded colors, and a doc comment on each prop.
3. **Put the shared change in its own commit**, before the app commit that uses it, so it can be reviewed on its own.
4. **Don't break other apps.** A shared change ships to DIW, shop-ops and auth too. Keep props backward-compatible, and check those apps still build and look right.
5. **Bump the version of every app that should pick up the change.** Images are tagged from each app's `package.json` version; DIW needed a version bump before its shared input fix deployed ("Bump apps/diw to 0.1.1 so the shared input fix deploys").

## Sign-in and access

The app has no login screens of its own. Copy DIW's `lib/auth/session.ts` and build on `@sdfwa/auth-client`, which now has staff linking (merged in PR #30).

- **Public pages render without a session.** Buttons that need sign-in ("I'm interested", "Log hours") link to `loginUrl(currentPath)`, which sends people to auth and back, as DIW's register button does.
- **Signed-in pages** (`/me`, logging hours, sending interest) call `getSession()` and use `session.user.memberId`.
- **Supervisor pages** need staff with a linked member: `requireLinkedMember(...)` returns the member ID or sends them to auth's `/link` page.
- **Staff pages** check Workspace groups with `hasGroup`, one read-only group and one editing group, both to be named.
- **`proxy.ts`** redirects signed-out visitors away from `/me` and `/admin`, as DIW's does for its admin routes. It only checks that a session cookie exists; every page and action still checks permissions on the server.
- **The Django app's own logins, `/join` page and Team group are not ported.**

## Migration order

Build one phase at a time, each its own pull request, and compare each against the Django app before moving on.

1. **Scaffold and port the logic.** Create `apps/volunteers` from DIW's shape, the schema from the data handoff, and its first migration. Port `grouping.py`, `hours.py`, `skills.py` and `scramble.py` to TypeScript with tests that check the same inputs give the same outputs as the Django code. Seed development data with the scrambler, never real data.
2. **Roles and the public open-roles page.** Role list, role detail, categories and the "open" rule. No sign-in needed.
3. **Sign-in and the member's own page.** `/me` with their roles, using auth for names.
4. **Interest.** The signed-in "I'm interested" flow and the staff screen that works through offers.
5. **Hours.** Logging, approval and the auto-approve rule.
6. **Board and reports.** The supervisor board, reports and org chart. Needs auth's batch member lookup first.
7. **Skills and matching.** Members' skills and interests, role skills, and ranked suggestions.
8. **Exports.** CSV first; Word and Excel only if still wanted.

Then import the current workbook into production, run both apps side by side for a short check, and retire the Django app.

## Working with a coding agent

Paste this section into the agent's instructions.

- **Never push to `main`.** A push to `main` deploys to production. Work on a branch per phase and open a pull request for Isaac to review.
- **Commit messages start with the app in brackets**, like the repo's history: `[volunteers] Add open roles page`, `[ui] Add Badge component`.
- **Shared component changes go in their own commit**, ahead of the app commit that uses them (see Components).
- **Before each pull request, run** `bun run typecheck`, `bun test` and `bun run build` for the app, plus a build of any other app a shared change touches. Say in the pull request what you couldn't run.
- **Read the matching DIW file first** before writing a page, action, query or test, and follow its pattern.
- **Track work in Linear** (team SDF), per `docs/agents/issue-tracker.md`.
- **Keep real member data out of the repo**: no workbook, export or database dump in commits. Use the scrambler for demo data.
- **Ask rather than guess** when the data handoff and this doc don't answer a question.

## Open questions

- [ ] What is the app called, and its folder and subdomain (`apps/volunteers`, `volunteers.sdfwa.org`)?
- [ ] Are Word and Excel exports needed, or are CSV and print-to-PDF enough?
- [ ] Which Workspace groups are the read-only and editing groups?
- [ ] When does auth's batch member lookup land? Phase 6 waits on it.
- [ ] When the `@sdwa/components` rework is ready, does this app move to it along with DIW?
