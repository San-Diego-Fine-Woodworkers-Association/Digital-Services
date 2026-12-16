CREATE TYPE "public"."hours_status" AS ENUM('pending', 'approved', 'rejected');--> statement-breakpoint
CREATE TYPE "public"."interest_status" AS ENUM('new', 'contacted', 'placed', 'closed');--> statement-breakpoint
CREATE SEQUENCE "public"."role_code_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "assignment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role_id" uuid NOT NULL,
	"member_id" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"notes" text DEFAULT '' NOT NULL,
	CONSTRAINT "assignment_ends_after_start" CHECK ("assignment"."end_date" >= "assignment"."start_date")
);
--> statement-breakpoint
CREATE TABLE "audit_event" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_event_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_user_id" text,
	"actor_label" text DEFAULT '' NOT NULL,
	"ip" text,
	"action" text NOT NULL,
	"object_type" text,
	"object_id" text,
	"changes" jsonb
);
--> statement-breakpoint
CREATE TABLE "hours_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"member_id" text NOT NULL,
	"role_id" uuid,
	"date_worked" date NOT NULL,
	"hours" numeric(4, 2) NOT NULL,
	"note" text DEFAULT '' NOT NULL,
	"status" "hours_status" DEFAULT 'pending' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hours_entry_within_a_day" CHECK ("hours_entry"."hours" > 0 and "hours_entry"."hours" <= 24),
	CONSTRAINT "hours_entry_decided" CHECK (("hours_entry"."status" = 'pending') = ("hours_entry"."decided_at" is null))
);
--> statement-breakpoint
CREATE TABLE "member_interest" (
	"member_id" text NOT NULL,
	"skill_id" uuid NOT NULL,
	CONSTRAINT "member_interest_member_id_skill_id_pk" PRIMARY KEY("member_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "member_skill" (
	"member_id" text NOT NULL,
	"skill_id" uuid NOT NULL,
	CONSTRAINT "member_skill_member_id_skill_id_pk" PRIMARY KEY("member_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "role_interest" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"role_id" uuid,
	"member_id" text NOT NULL,
	"message" text DEFAULT '' NOT NULL,
	"status" "interest_status" DEFAULT 'new' NOT NULL,
	"handler_notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_skill" (
	"role_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	CONSTRAINT "role_skill_role_id_skill_id_pk" PRIMARY KEY("role_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE "role" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text DEFAULT 'R' || lpad(nextval('role_code_seq')::text, 3, '0') NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"category" text NOT NULL,
	"parent_role_id" uuid,
	"recruiting" boolean DEFAULT false NOT NULL,
	"seats_wanted" integer DEFAULT 1 NOT NULL,
	"time_commitment" text DEFAULT '' NOT NULL,
	"hours_per_month" numeric(6, 2),
	"auto_approve_hours" boolean DEFAULT false NOT NULL,
	"job_description_url" text,
	"active" boolean DEFAULT true NOT NULL,
	CONSTRAINT "role_code_unique" UNIQUE("code"),
	CONSTRAINT "role_title_unique" UNIQUE("title"),
	CONSTRAINT "role_not_own_parent" CHECK ("role"."parent_role_id" <> "role"."id"),
	CONSTRAINT "role_seats_wanted_not_negative" CHECK ("role"."seats_wanted" >= 0)
);
--> statement-breakpoint
CREATE TABLE "skill" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"added_by_member_id" text
);
--> statement-breakpoint
ALTER TABLE "assignment" ADD CONSTRAINT "assignment_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hours_entry" ADD CONSTRAINT "hours_entry_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_interest" ADD CONSTRAINT "member_interest_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "member_skill" ADD CONSTRAINT "member_skill_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_interest" ADD CONSTRAINT "role_interest_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skill" ADD CONSTRAINT "role_skill_role_id_role_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."role"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_skill" ADD CONSTRAINT "role_skill_skill_id_skill_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skill"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role" ADD CONSTRAINT "role_parent_role_id_role_id_fk" FOREIGN KEY ("parent_role_id") REFERENCES "public"."role"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "assignment_member_idx" ON "assignment" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "assignment_role_idx" ON "assignment" USING btree ("role_id");--> statement-breakpoint
CREATE UNIQUE INDEX "assignment_one_active" ON "assignment" USING btree ("role_id","member_id") WHERE "assignment"."end_date" is null;--> statement-breakpoint
CREATE INDEX "audit_event_at_idx" ON "audit_event" USING btree ("at");--> statement-breakpoint
CREATE INDEX "audit_event_object_idx" ON "audit_event" USING btree ("object_type","object_id");--> statement-breakpoint
CREATE INDEX "hours_entry_member_date_idx" ON "hours_entry" USING btree ("member_id","date_worked");--> statement-breakpoint
CREATE INDEX "hours_entry_date_idx" ON "hours_entry" USING btree ("date_worked");--> statement-breakpoint
CREATE INDEX "hours_entry_status_idx" ON "hours_entry" USING btree ("status");--> statement-breakpoint
CREATE INDEX "role_interest_member_idx" ON "role_interest" USING btree ("member_id");--> statement-breakpoint
CREATE INDEX "role_interest_status_idx" ON "role_interest" USING btree ("status");--> statement-breakpoint
CREATE INDEX "role_category_idx" ON "role" USING btree ("category");--> statement-breakpoint
CREATE INDEX "role_parent_idx" ON "role" USING btree ("parent_role_id");--> statement-breakpoint
CREATE UNIQUE INDEX "skill_name_unique" ON "skill" USING btree (lower("name"));