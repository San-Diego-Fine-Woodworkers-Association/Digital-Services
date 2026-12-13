-- Rename the `volunteers` concept to `staff` (people with an @sdfwa.org account).
-- Hand-edited from drizzle-kit's output: it proposed DROP/ADD for the two
-- constraints after the table rename; RENAME CONSTRAINT is equivalent, keeps
-- every row and avoids re-validating the FK / rebuilding the unique index.
-- The primary key constraint is renamed for tidiness (drizzle does not track it).
ALTER TABLE "volunteers" RENAME TO "staff";--> statement-breakpoint
ALTER TABLE "staff" RENAME CONSTRAINT "volunteers_pkey" TO "staff_pkey";--> statement-breakpoint
ALTER TABLE "staff" RENAME CONSTRAINT "volunteers_google_sub_unique" TO "staff_google_sub_unique";--> statement-breakpoint
ALTER TABLE "staff" RENAME CONSTRAINT "volunteers_user_id_user_id_fk" TO "staff_user_id_user_id_fk";
