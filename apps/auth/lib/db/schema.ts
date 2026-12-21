import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

import { user } from "./auth-schema";

/**
 * Mirror of ProClass contacts joined with their primary membership (if any).
 * Owned by the hourly ETL; never written from a sign-in path.
 */
export const proclassUsersTable = pgTable("proclass_users", {
  memberId: text("member_id").primaryKey(),
  username: text("username"),
  email: text("email").notNull(),
  phone: text("phone"),
  firstName: text("first_name"),
  lastName: text("last_name"),
  address: text("address"),
  membership: text("membership"),
  memberSince: date("member_since"),
  active: boolean("active").notNull().default(true),
  lastSyncedAt: timestamp("last_synced_at").notNull().defaultNow(),
});

/**
 * Staff: people provisioned via @sdfwa.org Google SSO ("staff" is SDFWA's word
 * for anyone with an @sdfwa.org account — unpaid; it's a nonprofit). Distinct
 * from members — accounts are not auto-linked even at matching email.
 * Renamed from `volunteers` in migration 0008 (ALTER TABLE ... RENAME).
 */
export const staffTable = pgTable("staff", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  googleSub: text("google_sub").notNull().unique(),
  email: text("email").notNull(),
  name: text("name"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  groups: text("groups")
    .array()
    .notNull()
    .default(sql`'{}'::text[]`),
  lastGroupsSyncAt: timestamp("last_groups_sync_at"),
});

/**
 * Per-user trusted browser/device. Trust expires 90 days after issuedAt;
 * cookie alone isn't authoritative for the TTL check.
 */
export const trustedDevicesTable = pgTable(
  "trusted_devices",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    deviceId: text("device_id").notNull(),
    issuedAt: timestamp("issued_at").notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at").notNull().defaultNow(),
    userAgent: text("user_agent"),
  },
  (table) => [primaryKey({ columns: [table.userId, table.deviceId] })],
);

/**
 * Single-use, hashed, 15-min magic-link tokens. Two purposes share the table:
 *
 * - `sign_in` — first-login-per-device confirmation for a member. `userId` is
 *   the member's auth user; confirming signs that device in.
 * - `member_link` — a signed-in staff user linking a member record from a
 *   browser that member hasn't verified. `userId` is the STAFF user (only
 *   they can redeem it), `linkMemberId` the member, no poll token. Emailed to
 *   the member's address; /link/confirm redeems it.
 * - `staff_link` — a signed-in member starting "link my staff account".
 *   `userId` is the MEMBER's auth user, `linkMemberId` their member ID, and
 *   there is no poll token. The raw token lives only in an httpOnly cookie on
 *   the member's browser; after they sign in with Google, /link/complete
 *   redeems it for the new staff session. Redeeming never creates a session;
 *   it only writes `staff_member_link`.
 *
 * Every lookup MUST filter on `purpose`, so a token of one kind can never be
 * redeemed by the other flow.
 */
export const magicLinkTokensTable = pgTable(
  "magic_link_tokens",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    deviceId: text("device_id").notNull(),
    tokenHash: text("token_hash").notNull(),
    // Null for `staff_link` tokens (nothing polls for them).
    pollTokenHash: text("poll_token_hash"),
    purpose: text("purpose").notNull().default("sign_in"),
    linkMemberId: text("link_member_id"),
    expiresAt: timestamp("expires_at").notNull(),
    consumedAt: timestamp("consumed_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => [
    check(
      "magic_link_tokens_purpose_check",
      sql`(${table.purpose} = 'sign_in' AND ${table.pollTokenHash} IS NOT NULL AND ${table.linkMemberId} IS NULL)
        OR (${table.purpose} IN ('member_link', 'staff_link') AND ${table.linkMemberId} IS NOT NULL)`,
    ),
  ],
);

/**
 * Staff ↔ member link: which member record a staff (@sdfwa.org Google) login
 * has proven it owns. One staff login ↔ one member, enforced both ways (PK on
 * the staff user, UNIQUE on the member). Never conflated with member login:
 * it surfaces as `linkedMemberId`, never as `memberId`. While the linked
 * member is active, the staff session also carries that member's `member` +
 * `tier:*` claims (via `user.linked_membership`). A member login never gains
 * staff claims or groups from a link.
 *
 * Made two ways, both proving both identities in one browser:
 * - `member_id`: signed in as staff, the person enters the email and Member
 *   ID on their member record.
 * - `staff_signin`: signed in as a member, the person signs in with Google;
 *   the session that results is the staff one.
 * (`magic_link`: the earlier emailed-link flow; existing rows only.)
 *
 * `member_id` deliberately has no FK to `proclass_users` (ETL-owned mirror);
 * existence/activeness is checked when the link is made.
 *
 * `user.linked_member_id` mirrors `member_id` (written in the same
 * transaction) so session/JWT hooks can read it without a DB query.
 */
export const staffMemberLinkTable = pgTable(
  "staff_member_link",
  {
    authUserId: text("auth_user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    memberId: text("member_id").notNull().unique(),
    linkedAt: timestamp("linked_at").notNull().defaultNow(),
    /** `"self"` when the person linked themselves, otherwise the admin's auth user id. */
    linkedBy: text("linked_by").notNull(),
    /** `"member_id"` | `"staff_signin"` | `"admin"` | `"magic_link"` (legacy). */
    method: text("method").notNull(),
  },
  (table) => [
    check(
      "staff_member_link_method_check",
      sql`${table.method} IN ('member_id', 'staff_signin', 'admin', 'magic_link')`,
    ),
  ],
);

/**
 * Observability for the hourly ProClass ETL.
 */
export const syncRunsTable = pgTable("sync_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  status: text("status").notNull(), // 'running' | 'ok' | 'error'
  contactsScanned: integer("contacts_scanned").notNull().default(0),
  membersUpserted: integer("members_upserted").notNull().default(0),
  membersDeactivated: integer("members_deactivated").notNull().default(0),
  errorMessage: text("error_message"),
});

export const ghlSyncRunsTable = pgTable("ghl_sync_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  mode: text("mode").notNull(),
  status: text("status").notNull(),
  dryRun: boolean("dry_run").notNull().default(false),
  startedAt: timestamp("started_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
  membersScanned: integer("members_scanned").notNull().default(0),
  contactsUpserted: integer("contacts_upserted").notNull().default(0),
  tagsAdded: integer("tags_added").notNull().default(0),
  tagsRemoved: integer("tags_removed").notNull().default(0),
  memberErrors: integer("member_errors").notNull().default(0),
  membersUnchanged: integer("members_unchanged").notNull().default(0),
  errorMessage: text("error_message"),
  dryRunOutput: jsonb("dry_run_output"),
});

export const ghlContactStateTable = pgTable("ghl_contact_state", {
  email: text("email").primaryKey(),
  inputHash: text("input_hash").notNull(),
  syncedAt: timestamp("synced_at").notNull().defaultNow(),
});

export const staffRelations = relations(staffTable, ({ one }) => ({
  user: one(user, {
    fields: [staffTable.userId],
    references: [user.id],
  }),
}));

export const trustedDevicesRelations = relations(
  trustedDevicesTable,
  ({ one }) => ({
    user: one(user, {
      fields: [trustedDevicesTable.userId],
      references: [user.id],
    }),
  }),
);

export const magicLinkTokensRelations = relations(
  magicLinkTokensTable,
  ({ one }) => ({
    user: one(user, {
      fields: [magicLinkTokensTable.userId],
      references: [user.id],
    }),
  }),
);


export const staffMemberLinkRelations = relations(
  staffMemberLinkTable,
  ({ one }) => ({
    user: one(user, {
      fields: [staffMemberLinkTable.authUserId],
      references: [user.id],
    }),
  }),
);
