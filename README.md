# SDFWA Digital Services
A TypeScript monorepo for SDFWA digital services, built with Next.js, React, and PostgreSQL.

## Technology Stack
| Layer | Technology |
|---|---|
| Runtime | Node.js >= 24, [Bun](https://bun.sh) 1.3.x (package manager) |
| Language | TypeScript 5.9 |
| Monorepo | [Turborepo](https://turbo.build) |
| Frontend | Next.js 16, React 19, Tailwind CSS 4 |
| Database | PostgreSQL, [Drizzle ORM](https://orm.drizzle.team) |
| Auth | Shared SSO via `apps/auth` (Better-Auth backend), consumed through `@sdfwa/auth-client` |
| Tooling | ESLint, Prettier |

## Repository Structure
```text
├── apps/
│   ├── auth/                # SSO service (Better-Auth), port 3002 — uses @sdwa/components
│   ├── diw/                 # Design in Wood registration app, port 3000 — uses @sdfwa/ui
│   └── shop-ops/            # Shop operations app — uses @sdfwa/ui
├── packages/
│   ├── components/          # @sdwa/components — React Aria component library (published to npm)
│   ├── tokens/              # @sdwa/tokens — theme CSS, fonts, ThemeProvider (published to npm)
│   ├── ui/                  # @sdfwa/ui — legacy shadcn/Radix components, being replaced
│   ├── auth-client/         # @sdfwa/auth-client — SSO client for apps
│   ├── eslint-config/
│   └── typescript-config/
├── docs/
│   ├── adr/                 # Architecture decision records
│   └── design-system/       # Design system vocabulary + npm publishing process
├── .changeset/              # Pending version bumps for the published packages
├── docker-compose.yml       # Local PostgreSQL + Adminer
└── turbo.json
```

## Prerequisites
- Node.js >= 24
- Bun 1.3.x (`npm install -g bun` or see [bun.sh](https://bun.sh))
- Docker (optional, for local PostgreSQL via `docker compose`)

## Getting Started

### 1. Install dependencies
```bash
bun install
```

### 2. Environment variables
Create `.env` in `apps/diw/` (or at the repo root if the app loads it) with:
```env
DATABASE_CONNECTION_STRING=postgres://admin:admin@localhost:5432/diw
```
Adjust the URL if you use different Postgres credentials or host.

### 3. Start the database (optional)
For local Postgres + Adminer (DB UI on port `8080`):
```bash
docker compose up -d
```
Then create the database your connection string uses (e.g. `diw`, and `auth`
for the auth app) via Adminer or `psql`, and **apply migrations**:
```bash
bun run db:migrate
```
Run this every time you bring the database up against a fresh volume — it
applies all pending migrations across apps so your local schema matches
production.

> **Use `db:migrate`, not `db:push`, for the auth app.** `db:push` syncs the
> schema without recording Drizzle's migration journal, so a later
> `db:migrate` re-runs every migration from `0000` and fails with "relation
> already exists." If a local DB lands in that state, drop and recreate it,
> then `db:migrate`.

### 4. Run the app

**Development (app only):**
```bash
bun run dev --filter=diw
```
Open http://localhost:3000 (Next.js + Turbopack).

**Production build:**
```bash
bun run build --filter=diw
```
Then from `apps/diw`:
```bash
bun run start
```

## Scripts
| Command | Description |
|---|---|
| `bun dev` | Start all apps/packages in development mode |
| `bun run build` | Build all workspaces (Turbo) |
| `bun run start:dev` | Start Docker Compose + Turbo dev (via `scripts/dev.js`) |
| `bun run db:generate` | Generate Drizzle migrations |
| `bun run db:migrate` | Run Drizzle migrations |
| `bun run lint` | Lint all workspaces |
| `bun run format` | Format code with Prettier |
| `bun run storybook` | Run Storybook for `@sdwa/components` on port 6006 |
| `bun run changeset` | Record a version bump for a published package |

## Design system

`@sdwa/components` (React Aria + Tailwind) and `@sdwa/tokens` live in
`packages/` and are consumed by apps as `workspace:*` dependencies, so a
component change is picked up by the app on the next `bun run dev` — no
linking or publishing needed. Apps migrate from `@sdfwa/ui` to
`@sdwa/components` one at a time; `auth` is first. Parity means functional and
accessibility parity, not pixel parity — see
[ADR 0001](docs/adr/0001-functional-parity-not-pixel-parity.md) and
[docs/design-system/context.md](docs/design-system/context.md).

Browse the components in Storybook:

```bash
bun run storybook   # http://localhost:6006
```

The two packages are also published to npm under the public `@sdwa` scope via
changesets. If your change affects a published package, add a changeset:

```bash
bun run changeset
```

See [docs/design-system/publishing.md](docs/design-system/publishing.md) for the
release flow.

## Database
- **ORM:** Drizzle (schema and migrations live under `apps/diw/lib/db/` and `apps/diw/drizzle/`)
- **Config:** `apps/diw/drizzle.config.ts` (uses `DATABASE_CONNECTION_STRING`)

Generate and apply migrations:
```bash
bun run db:generate   # create migration files from schema changes (interactive)
bun run db:migrate    # apply pending migrations (run after `docker compose up`)
```
`db:generate` prompts when it can't tell a column rename from a drop+add —
pick the `~ old › new   rename column` option to preserve data. It emits DDL
only, so any data backfill/remap must be appended to the generated `.sql` by
hand.

## Workspaces
- `auth` — SSO service; first app on `@sdwa/components`.
- `diw` — Main Next.js application for Design in Wood project.
- `shop-ops` — Shop operations app.
- `@sdwa/components` / `@sdwa/tokens` — React Aria design system, published to npm.
- `@sdfwa/ui` — Shared UI components (Radix UI, Tailwind, etc.); used by `diw`.
- `@sdfwa/eslint-config` — Shared ESLint config (Next, React, TypeScript, Prettier).
- `@sdfwa/typescript-config` — Shared TypeScript base config.

## License
Proprietary.