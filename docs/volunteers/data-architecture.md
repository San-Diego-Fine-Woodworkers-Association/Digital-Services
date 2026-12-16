# Volunteer app data architecture handoff

Dec 10, 2026 · @Isaac Smith

## Purpose

The volunteer app moves into the Digital Services monorepo as a new Next.js app with its own Postgres database, and gets people and logins from the existing auth app. This doc says where each kind of data lives and why, so the existing Python prototype can be ported without inventing its own user store.

A working Django prototype already exists at [pauld0001/sdfwa-volunteers](https://github.com/pauld0001/sdfwa-volunteers). Most of its tables carry over; "Mapping from the Django prototype" below says what moves, what changes and what goes away.

- **Audience:** the volunteer building the app, and the coding agent he works with. Hand the agent this whole doc as context before it touches the schema.
- **Status:** architectural guidance, not a final spec. Features are still open; the model below covers what the current Shop Roles spreadsheet does, plus room for supervision and notes.
- **Out of scope:** the front-end migration from Python to Next.js. That gets its own doc.
- **Repo:** `San-Diego-Fine-Woodworkers-Association/Digital-Services` (Turborepo, Next.js 16, Drizzle ORM, Postgres, deployed with Dokploy).

## Where data lives

The volunteer app gets a new Postgres database of its own, and that database holds only what no other system already knows: roles, who holds them, and supervision. People come from auth, which mirrors ProClass members and Google Workspace staff.

*Diagram: The volunteer app owns roles and assignments; people come from auth (systems map · what each system owns)*

| Data | Home | Why |
| --- | --- | --- |
| Roles, assignments, role interest, notes | New volunteer Postgres database | Nothing else stores this today |
| Member names, emails, phones, tiers | ProClass, mirrored by auth | Already synced hourly; copying it creates stale data |
| Logins, sessions, staff groups | Auth app and Google Workspace | One sign-on across all SDFWA apps |
| Messages and campaigns to volunteers | GoHighLevel, written only by auth | GoHighLevel users can email volunteers by role without access to this app |
| Design in Wood fair shifts | DIW database | A separate program; nothing is shared |

**GoHighLevel gets a copy of role data, and only auth writes to it.** Postgres stays the source of truth. Whenever an assignment changes, the volunteer app sends that member's role tags to auth, and auth pushes them to GoHighLevel. Someone with only CRM access can then email, for example, everyone tagged `vol-category:ta` about a related opening.

- **A shared capability in auth, not a per-app integration.** Auth already syncs members to GoHighLevel. It gains one endpoint, wrapped in `@sdfwa/auth-client`, where any app sets the full list of tags for a member under its own namespace. Auth holds the only GoHighLevel API key and handles batching, retries and rate limits.
- **One namespace per app.** The volunteer app owns `vol-`: `vol-role:<role-slug>`, `vol-category:<category>`, and `vol-active` for anyone holding at least one role. An app can only replace tags in its own namespace, so apps never overwrite each other or auth's own tags.
- **Asynchronous and idempotent.** The app sends the complete tag set each time; auth stores it and pushes only contacts whose tags changed, using the hash pattern its sync already has. A GoHighLevel outage never blocks a write in the volunteer app.
- **Never read it back.** Tags edited by hand in GoHighLevel are overwritten on the next push.
- **Why not keep it in GoHighLevel:** it can't hold the role tree, history or per-supervisor permissions, and hand edits there would drift from the real assignments.
- **Sequencing:** the auth endpoint is new work and can land after the app. Until then, the volunteer app works without GoHighLevel; a one-time backfill sends every member's tags once the endpoint exists.

## Identity and access

The app never stores passwords, sessions or contact details. It asks the auth app who someone is through `@sdfwa/auth-client`, and stores only stable IDs.

| Who | How they sign in | What the session carries | Key to store |
| --- | --- | --- | --- |
| Member (any of the \~1,000) | Member login (magic link, ProClass-backed) | `claims: ["member", "tier:<level>"]`, `memberId` | `memberId` (ProClass ID) |
| Supervisor, coordinator or admin | Google, @sdfwa.org account | `claims: ["volunteer"]`, `groups: [...]` | auth `user.id` |

Useful SDK calls: `getServerSession`, `getCurrentUser`, `requireClaim`, `requireGroup`, and the pure checks `hasGroup`, `hasAnyGroup`, `isMember`. Gate admin screens on Google Workspace groups with `requireGroup`, not on email addresses.

Two traps the agent must know about:

1. **"Volunteer" already means something in auth.** The `volunteer` claim means "signed in with an @sdfwa.org Google account". SDFWA is renaming that concept "staff" (anyone with an @sdfwa.org account); until auth ships the rename, read the volunteer claim as "staff". In this app, a volunteer is a member who holds a role. Name the app's concept something distinct in code (for example `assignment` or `roleHolder`), and never treat the `volunteer` claim as "is a shop volunteer".
2. **Google logins and member logins are not linked today.** Auth deliberately keeps them separate, even when emails match, so a supervisor who signs in with Google is not automatically their member record. Every supervisor is required to sign in with an @sdfwa.org account, so every supervisor needs a link. Auth will own that link (next section); the volunteer app only reads it.

### Linking staff logins to member records

The link lives in auth because every app needs it, and staff prove the link themselves, so nobody ever searches the member list and no member emails are exposed.

1. A staff user signed in with Google opens auth's link page (for example `auth.sdfwa.org/link`).
2. On that page they also sign in with their member login, the magic link sent to their ProClass email. That proves they own that member record. Staff are always members too, so every staff login has a member record to link.
3. Auth stores the pairing of auth user ID and ProClass member ID in its own `staff_member_link` table. There is no name matching, so two members with the same name never get mixed up.
4. The session and `@sdfwa/auth-client` expose the linked member ID, or null when unlinked. Any app that needs it checks it, and sends unlinked staff to the link page with a return URL.
5. An admin screen in auth handles edge cases: unlinking, and linking someone who can't receive their member email.

Auth needs three things before supervisor and report features work:

- **The link page and the "staff" rename** (merged in PR #30).
- **A staff-only batch member lookup:** many member IDs in, names, emails and phones out, in one call. The prototype's reports, board, org chart and exports show hundreds of members per page; one lookup per member is too slow, and copying the member list into this app is what we're avoiding.

Everything else can follow as the app is built.

## Core data model

The heart of the model is one join: a member holds a role through an assignment. Hours, skills and interest hang off that, as they do in the Django prototype. SDFWA is a single organization, so there is no tenant ID; access is scoped by the supervision tree instead.

| Table | What it holds | Key columns |
| --- | --- | --- |
| `role` | A volunteer position, such as "TA Turning" or "Shift Supervisor" | `id`, `code`, `title`, `description`, `category`, `parent_role_id`, `recruiting`, `seats_wanted`, `time_commitment`, `hours_per_month`, `auto_approve_hours`, `job_description_url`, `active` |
| `assignment` | One member holding one role | `id`, `role_id`, `member_id`, `start_date`, `end_date` (null = active), `notes` |
| `role_interest` | A signed-in member's "I'd like to help" offer for one role or any role | `id`, `role_id` (null = any role), `member_id`, `message`, `status` (new, contacted, placed, closed), `handler_notes`, `created_at` |
| `hours_entry` | Time a volunteer logged; counts once approved | `id`, `member_id`, `role_id` (null = general), `date_worked`, `hours`, `note`, `status` (pending, approved, rejected), `decided_by`, `decided_at`, `created_at` |
| `skill` | The shared list of skills | `id`, `name`, `added_by_member_id` |
| `member_skill`, `member_interest`, `role_skill` | What members can do, want to learn, and what roles call for | `member_id` or `role_id`, `skill_id` |
| `audit_event` | Append-only log of sign-ins, views, exports and every change | `id`, `at`, `actor_user_id`, `actor_label`, `ip`, `action`, `object_type`, `object_id`, `changes` (jsonb) |

Rules that keep it clean:

- **Store `member_id`, never names, emails or phones.** Look those up from auth when rendering, along with membership tier.
- **Use soft ends, not deletes.** When someone leaves a role, set `end_date`. That keeps history for "who did this before" and for hours reporting.
- **Derive "open", don't store it.** A role is open when `recruiting` is set or `seats_wanted` is more than its count of active assignments.
- **Categories replace the spreadsheet's extra tabs.** TA List, Shift Supervisors, Area Stewards and Tool Leads are filters on `role.category`.
- **Every write goes to `audit_event`.** The app has no way to change or delete those rows, as in the prototype.
- **Hours count only once approved.** Auto-approval follows the prototype's rule: the role allows it, the member held that role on the date, and the day's total stays at 12 hours or under.
- **Notes start small.** The handler notes on an interest cover "follow up with this person". A general notes table waits until someone asks for it.

## Supervision and visibility

Supervision hangs on roles, not people: each role has one `parent_role_id`, and whoever holds the parent role supervises everyone in the roles below it. When a supervisor changes, the tree stays intact; only the assignment changes.

*Diagram: A supervisor sees everyone in the roles below the roles they hold (supervision tree · visibility follows roles)*

Member 1 sees all three roles below the director role; Member 2 sees only A1 and A2.

- **Working out "my volunteers":** the session's linked member ID, read from auth's `staff_member_link` table, then that member's active assignments, then every role below those (a recursive query in Postgres).
- **Supervisors must be staff:** anyone in a supervising role signs in with an @sdfwa.org Google account, so their messages and access go through SDFWA-controlled accounts. Members without one can hold roles but can't supervise in the app.
- **Admins:** members of the admin Google group see everything.
- **Members:** see their own assignments, open roles, and their own role interest. Nothing about other volunteers.
- **Two people supervising one area:** both hold the same supervising role, as two assignments. No second parent.
- **Enforce it on the server** in every query, not by hiding things in the UI.

### Suggested: supervise by role, not by person

The Django prototype attaches supervision to people: each role points at the member who supervises it (`Role.supervisor`), one level deep. That matches the workbook's "Provides Direction" column. The suggestion here is to move to roles, for three reasons:

- **Supervisors can have supervisors.** A role tree gives the chain directly. With people, "my supervisor" has to be worked out from whoever supervises the roles I hold, which is ambiguous when those roles have different supervisors.
- **Handover is one change.** When a supervisor steps down, ending their assignment to the supervising role and assigning the next person moves every role under them at once. The prototype's "hand all of this supervisor's roles to someone else" screen does the same job by hand.
- **History survives.** Past assignments to a supervising role record who supervised what, and when.

Moving over: give each person in "Provides Direction" a supervising role (most already hold one; about 11 don't), assign them to it, and point the roles they direct at it with `parent_role_id`. Talk this through with the prototype's author before building; the person-based model is the fallback if it doesn't fit how the shop works.

## Public pages and sign-in

Show as much as possible without sign-in, and ask for it only when someone acts, the way the Design in Wood app does (`loginUrl()` in `apps/diw/lib/auth/session.ts` sends people to auth's login with a return path).

| Who | What they can do |
| --- | --- |
| Anyone, no sign-in | Browse open roles and every role's description, time commitment, category and supervisor's name. No volunteer names or contact details are shown. "I'm interested" and "Log hours" buttons send them to sign in, then back. |
| Signed-in member | Send an "I'm interested" offer; log hours; see their own roles, hours and skills; edit their skills and interests. |
| Supervisor (staff, linked) | Their own volunteers, per the supervision rules: assignments, hours to approve, interest for their roles. |
| Staff in the read-only group | All reports and the board, read-only. |
| Staff in the editing group | Edit roles and assignments, approve hours, handle interest, export. |

Every action needs member sign-in, so each interest offer and hours entry arrives tied to a member ID, and whoever handles it can see that member's name, contact details and membership tier from auth. It also means no public form to protect from spam.

## Mapping from the Django prototype

| Prototype | In the new app |
| --- | --- |
| `Member` (local copy of the ProClass list) | Dropped. Names, emails, phones and membership come from auth; only `member_id` and volunteer data (skills, interests) stay. |
| Django users, `/join`, passwords, the Team group, login throttling | Dropped. Members sign in through auth; staff use @sdfwa.org with Workspace groups. |
| `Role` | `role`. `group` becomes `category`; `supervisor` and `reports_to` become `parent_role_id` (see the suggestion above). |
| `Assignment` | `assignment`, unchanged in spirit. |
| `Interest` | `role_interest`. Contact fields dropped, because sending interest requires sign-in; `staff_notes` becomes `handler_notes`. |
| `HoursEntry` | `hours_entry`. The typed name and member ID go away because logging requires sign-in. |
| `Skill` and its links | `skill`, `member_skill`, `member_interest`, `role_skill`. |
| `AuditEvent` | `audit_event`. |
| Group suggestion (`grouping.py`), hours estimate (`hours.py`), skill suggestion and matching (`skills.py`) | Port the logic to TypeScript as plain functions; it is well isolated. |
| `scramble.py` and the `--scramble` import | Port it for demo and development data; never use real data outside production. |
| Reports, board, org chart, exports | Rebuild on `@sdfwa/ui`. They need auth's batch member lookup (see Identity and access). |

## Migrating from the Shop Roles spreadsheet

Two versions of the workbook exist. The prototype's importer (`import_workbook.py`) reads one with separate Members, Roles and Assignments sheets; the "Shop Roles" version has one row per person per role, with the other nine tabs as filters. Import from whichever is current, and skip any Members sheet, since members come from auth. The Shop Roles version has about 350 rows across about 217 role names and 210 people; 64 people hold more than one role, and about 30 rows are open seats.

1. **Build the role list first.** Collapse rows to distinct role names, trimming stray spaces and fixing near-duplicates by hand. Count rows per role to set `seats_wanted`.
2. **Match people to members.** Look up each volunteer by email through auth's member search, then by name for rows with no email (about 40% have none). Put every unmatched person on a review list; don't create placeholder members.
3. **Load assignments.** One `assignment` per filled row, `status = active`, with the row's "Date Updated" as `started_on`.
4. **Rebuild the hierarchy by hand.** The "Provides Direction" column names a person, not a role. Someone who knows the shop should decide which role each director holds, then set `parent_role_id` from that.
5. **Carry the free text as it is.** "Job Description" and "Time Commitment" go into `description` and `time_commitment` unchanged.

Run the import as a repeatable script against a fresh database, not a one-off by hand, so it can be re-run after the role list is cleaned up. Don't commit the spreadsheet or any export of it: it contains members' emails and phone numbers.

## Rules for the coding agent

Paste this section into the agent's instructions as is.

**Do**

- Create the app at `apps/<name>` with its schema in `lib/db/schema.ts`, following `apps/shop-ops` and `apps/diw`.
- Use Drizzle ORM and generated migrations; apply them with `bun run db:migrate`.
- Use its own Postgres database, set by `DATABASE_CONNECTION_STRING` in the app's `.env`.
- Get users, sessions and gating only from `@sdfwa/auth-client`.
- Read the linked member ID from the session; if it's missing on a supervisor page, send the person to auth's link page. Never build linking or member search in this app.
- Port the prototype's isolated logic (grouping, hours estimate, skill matching, scrambling) as plain TypeScript functions with tests, before building pages on top.
- Use `@sdfwa/ui` components before writing new ones.
- Check permissions on the server for every read and write, using the supervision rules.
- Seed local development with fake data, never with the real spreadsheet.

**Don't**

- Don't port the prototype's Django users, `/join`, passwords, Team group or local member list.
- Don't read or write the auth database, or the `diw` database, directly. Talk to auth through its SDK and API only.
- Don't copy names, emails or phones into this app's tables.
- Don't build login, password or session handling.
- Don't use the `volunteer` claim to mean "shop volunteer".
- Don't add a tenant or organization ID.
- Don't call GoHighLevel directly or hold its API key; send tags through auth, and never read data back from GoHighLevel.

## Open questions

- [ ] Does supervising by role fit how the shop works? Settle it with the prototype's author before building.
- [ ] Who builds auth's batch member lookup, and when?
- [ ] Which Google Workspace groups are the read-only and editing groups?
- [ ] Should supervisor names stay public on the open roles pages, as in the prototype?
- [ ] Are the proposed GoHighLevel tag names right, and when does auth's tag endpoint land?
- [ ] What is the app called, and where is it hosted?
- [ ] Has PR #30 (link page and "staff" rename) been deployed and checked with a real member and staff sign-in?
