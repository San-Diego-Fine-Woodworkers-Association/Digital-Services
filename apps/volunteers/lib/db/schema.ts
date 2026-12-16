import { relations, sql } from "drizzle-orm";
import {
	type AnyPgColumn,
	bigint,
	boolean,
	check,
	date,
	index,
	integer,
	jsonb,
	numeric,
	pgEnum,
	pgSequence,
	pgTable,
	primaryKey,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

/**
 * People live in the auth app. This database stores only their ProClass `member_id`, or an auth user
 * ID for staff acting on a record. Never add names, e-mails or phones here: look them up when rendering.
 */

const at = (name: string) => timestamp(name, { withTimezone: true });

export const roleCodeSequence = pgSequence("role_code_seq");

/**
 * A volunteer position. Supervision follows the tree: whoever holds the parent role supervises
 * everyone in the roles below it.
 */
export const roleTable = pgTable(
	"role",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		/** Short label such as R042, filled in automatically. */
		code: text("code")
			.notNull()
			.unique()
			.default(sql`'R' || lpad(nextval('role_code_seq')::text, 3, '0')`),
		title: text("title").notNull().unique(),
		description: text("description").notNull().default(""),
		category: text("category").notNull(),
		parentRoleId: uuid("parent_role_id").references((): AnyPgColumn => roleTable.id),
		recruiting: boolean("recruiting").notNull().default(false),
		/**
		 * A role is open while it's recruiting or has fewer active assignments than this. The default of
		 * 1 makes an empty role open, as in the prototype.
		 */
		seatsWanted: integer("seats_wanted").notNull().default(1),
		timeCommitment: text("time_commitment").notNull().default(""),
		/** Per person. Estimated from the time commitment unless typed in. */
		hoursPerMonth: numeric("hours_per_month", { precision: 6, scale: 2 }),
		autoApproveHours: boolean("auto_approve_hours").notNull().default(false),
		jobDescriptionUrl: text("job_description_url"),
		active: boolean("active").notNull().default(true),
	},
	(t) => [
		index("role_category_idx").on(t.category),
		index("role_parent_idx").on(t.parentRoleId),
		check("role_not_own_parent", sql`${t.parentRoleId} <> ${t.id}`),
		check("role_seats_wanted_not_negative", sql`${t.seatsWanted} >= 0`),
	],
);

/** One member holding one role. Never deleted: set an end date. */
export const assignmentTable = pgTable(
	"assignment",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		roleId: uuid("role_id")
			.notNull()
			.references(() => roleTable.id),
		memberId: text("member_id").notNull(),
		/** Null when nobody recorded it. */
		startDate: date("start_date"),
		/** Null while the member holds the role. */
		endDate: date("end_date"),
		notes: text("notes").notNull().default(""),
	},
	(t) => [
		index("assignment_member_idx").on(t.memberId),
		index("assignment_role_idx").on(t.roleId),
		// Holding the same role twice at once would fill two of its seats with one person.
		uniqueIndex("assignment_one_active")
			.on(t.roleId, t.memberId)
			.where(sql`${t.endDate} is null`),
		check("assignment_ends_after_start", sql`${t.endDate} >= ${t.startDate}`),
	],
);

export const interestStatus = pgEnum("interest_status", ["new", "contacted", "placed", "closed"]);

/** A member's "I'd like to help" offer. */
export const roleInterestTable = pgTable(
	"role_interest",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		/** Null = any role. */
		roleId: uuid("role_id").references(() => roleTable.id),
		memberId: text("member_id").notNull(),
		message: text("message").notNull().default(""),
		status: interestStatus("status").notNull().default("new"),
		handlerNotes: text("handler_notes").notNull().default(""),
		createdAt: at("created_at").notNull().defaultNow(),
	},
	(t) => [
		index("role_interest_member_idx").on(t.memberId),
		index("role_interest_status_idx").on(t.status),
	],
);

export const hoursStatus = pgEnum("hours_status", ["pending", "approved", "rejected"]);

/** Time a volunteer logged. Counts only once approved. */
export const hoursEntryTable = pgTable(
	"hours_entry",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		memberId: text("member_id").notNull(),
		/** Null = general volunteering. */
		roleId: uuid("role_id").references(() => roleTable.id),
		/** The San Diego calendar date. */
		dateWorked: date("date_worked").notNull(),
		hours: numeric("hours", { precision: 4, scale: 2 }).notNull(),
		note: text("note").notNull().default(""),
		status: hoursStatus("status").notNull().default("pending"),
		/** Auth user ID. Null on a decided entry means the role's auto-approve setting decided it. */
		decidedBy: text("decided_by"),
		decidedAt: at("decided_at"),
		createdAt: at("created_at").notNull().defaultNow(),
	},
	(t) => [
		index("hours_entry_member_date_idx").on(t.memberId, t.dateWorked),
		index("hours_entry_date_idx").on(t.dateWorked),
		index("hours_entry_status_idx").on(t.status),
		check("hours_entry_within_a_day", sql`${t.hours} > 0 and ${t.hours} <= 24`),
		check("hours_entry_decided", sql`(${t.status} = 'pending') = (${t.decidedAt} is null)`),
	],
);

/** The shared list of things members can do and roles call for. */
export const skillTable = pgTable(
	"skill",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		name: text("name").notNull(),
		/** Set when a member wrote the skill in. Null for the starting list. */
		addedByMemberId: text("added_by_member_id"),
	},
	(t) => [uniqueIndex("skill_name_unique").on(sql`lower(${t.name})`)],
);

const skillId = () =>
	uuid("skill_id")
		.notNull()
		.references(() => skillTable.id, { onDelete: "cascade" });

/** What a member can do. */
export const memberSkillTable = pgTable(
	"member_skill",
	{ memberId: text("member_id").notNull(), skillId: skillId() },
	(t) => [primaryKey({ columns: [t.memberId, t.skillId] })],
);

/** What a member would like to do or learn. */
export const memberInterestTable = pgTable(
	"member_interest",
	{ memberId: text("member_id").notNull(), skillId: skillId() },
	(t) => [primaryKey({ columns: [t.memberId, t.skillId] })],
);

/** What a role calls for. */
export const roleSkillTable = pgTable(
	"role_skill",
	{
		roleId: uuid("role_id")
			.notNull()
			.references(() => roleTable.id, { onDelete: "cascade" }),
		skillId: skillId(),
	},
	(t) => [primaryKey({ columns: [t.roleId, t.skillId] })],
);

/** Append-only log of views, exports and changes. Never write code that updates or deletes these rows. */
export const auditEventTable = pgTable(
	"audit_event",
	{
		id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
		at: at("at").notNull().defaultNow(),
		/** Auth user ID. Null when a script or the app itself acted. */
		actorUserId: text("actor_user_id"),
		/** What acted when it wasn't a person, such as "workbook import". Never a person's name or e-mail. */
		actorLabel: text("actor_label").notNull().default(""),
		ip: text("ip"),
		action: text("action").notNull(),
		objectType: text("object_type"),
		objectId: text("object_id"),
		/** `{ field: [old, new] }` */
		changes: jsonb("changes").$type<Record<string, [unknown, unknown]>>(),
	},
	(t) => [
		index("audit_event_at_idx").on(t.at),
		index("audit_event_object_idx").on(t.objectType, t.objectId),
	],
);

export const roleRelations = relations(roleTable, ({ one, many }) => ({
	parent: one(roleTable, {
		fields: [roleTable.parentRoleId],
		references: [roleTable.id],
		relationName: "supervision",
	}),
	children: many(roleTable, { relationName: "supervision" }),
	assignments: many(assignmentTable),
	interests: many(roleInterestTable),
	hours: many(hoursEntryTable),
	skills: many(roleSkillTable),
}));

export const assignmentRelations = relations(assignmentTable, ({ one }) => ({
	role: one(roleTable, { fields: [assignmentTable.roleId], references: [roleTable.id] }),
}));

export const roleInterestRelations = relations(roleInterestTable, ({ one }) => ({
	role: one(roleTable, { fields: [roleInterestTable.roleId], references: [roleTable.id] }),
}));

export const hoursEntryRelations = relations(hoursEntryTable, ({ one }) => ({
	role: one(roleTable, { fields: [hoursEntryTable.roleId], references: [roleTable.id] }),
}));

export const skillRelations = relations(skillTable, ({ many }) => ({
	members: many(memberSkillTable),
	interestedMembers: many(memberInterestTable),
	roles: many(roleSkillTable),
}));

export const memberSkillRelations = relations(memberSkillTable, ({ one }) => ({
	skill: one(skillTable, { fields: [memberSkillTable.skillId], references: [skillTable.id] }),
}));

export const memberInterestRelations = relations(memberInterestTable, ({ one }) => ({
	skill: one(skillTable, { fields: [memberInterestTable.skillId], references: [skillTable.id] }),
}));

export const roleSkillRelations = relations(roleSkillTable, ({ one }) => ({
	role: one(roleTable, { fields: [roleSkillTable.roleId], references: [roleTable.id] }),
	skill: one(skillTable, { fields: [roleSkillTable.skillId], references: [skillTable.id] }),
}));
