CREATE TABLE "staff_member_link" (
	"auth_user_id" text PRIMARY KEY NOT NULL,
	"member_id" text NOT NULL,
	"linked_at" timestamp DEFAULT now() NOT NULL,
	"linked_by" text NOT NULL,
	"method" text NOT NULL,
	CONSTRAINT "staff_member_link_member_id_unique" UNIQUE("member_id"),
	CONSTRAINT "staff_member_link_method_check" CHECK ("staff_member_link"."method" IN ('magic_link', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "magic_link_tokens" ALTER COLUMN "poll_token_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "linked_member_id" text;--> statement-breakpoint
ALTER TABLE "magic_link_tokens" ADD COLUMN "purpose" text DEFAULT 'sign_in' NOT NULL;--> statement-breakpoint
ALTER TABLE "magic_link_tokens" ADD COLUMN "link_member_id" text;--> statement-breakpoint
ALTER TABLE "staff_member_link" ADD CONSTRAINT "staff_member_link_auth_user_id_user_id_fk" FOREIGN KEY ("auth_user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "magic_link_tokens" ADD CONSTRAINT "magic_link_tokens_purpose_check" CHECK (("magic_link_tokens"."purpose" = 'sign_in' AND "magic_link_tokens"."poll_token_hash" IS NOT NULL AND "magic_link_tokens"."link_member_id" IS NULL)
        OR ("magic_link_tokens"."purpose" = 'member_link' AND "magic_link_tokens"."link_member_id" IS NOT NULL));