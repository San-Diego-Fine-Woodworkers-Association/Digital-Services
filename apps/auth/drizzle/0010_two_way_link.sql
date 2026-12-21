ALTER TABLE "magic_link_tokens" DROP CONSTRAINT "magic_link_tokens_purpose_check";--> statement-breakpoint
ALTER TABLE "staff_member_link" DROP CONSTRAINT "staff_member_link_method_check";--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "linked_membership" text;--> statement-breakpoint
-- The emailed staff→member link flow is retired; its tokens live 15 minutes.
DELETE FROM "magic_link_tokens" WHERE "purpose" = 'member_link';--> statement-breakpoint
-- Staff already linked to an active member get that member's membership.
UPDATE "user" u SET "linked_membership" = p."membership"
  FROM "proclass_users" p
  WHERE u."account_origin" = 'google' AND u."linked_member_id" = p."member_id" AND p."active" = true;--> statement-breakpoint
ALTER TABLE "magic_link_tokens" ADD CONSTRAINT "magic_link_tokens_purpose_check" CHECK (("magic_link_tokens"."purpose" = 'sign_in' AND "magic_link_tokens"."poll_token_hash" IS NOT NULL AND "magic_link_tokens"."link_member_id" IS NULL)
        OR ("magic_link_tokens"."purpose" = 'staff_link' AND "magic_link_tokens"."link_member_id" IS NOT NULL));--> statement-breakpoint
ALTER TABLE "staff_member_link" ADD CONSTRAINT "staff_member_link_method_check" CHECK ("staff_member_link"."method" IN ('member_id', 'staff_signin', 'admin', 'magic_link'));