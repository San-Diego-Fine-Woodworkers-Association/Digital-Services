# Volunteers

SDFWA's volunteer roles: who holds them, who supervises them, and the hours people put in. It replaces
the Django prototype. `docs/volunteers/` at the repo root explains the design.

This app stores member IDs only. Names, e-mails, phones and sign-in come from `apps/auth`.

## Run it locally

Create `apps/volunteers/.env`:

```env
DATABASE_CONNECTION_STRING=postgres://admin:admin@localhost:5432/volunteers
AUTH_BASE_URL=http://localhost:3002
APP_BASE_URL=http://localhost:3003
```

Then, with the repo's Postgres running and a `volunteers` database created in it, run these here:

```bash
bun run db:migrate
bun run db:seed      # invented data; only fills an empty local database
bun run dev          # http://localhost:3003
```

The auth app has to be running too (`bun run dev` in `apps/auth`).

## Tests

`bun test` checks the ported logic against results recorded from the prototype.
`__tests__/fixtures/generate.py` says how to record them again.

Never commit the volunteer workbook, an export or a database dump.
