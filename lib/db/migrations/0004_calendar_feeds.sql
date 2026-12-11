-- Private calendar subscription feeds. Purely additive: nullable tokens, and a
-- boolean with a default, so no existing row needs touching.
--
-- Apply directly (not with `drizzle-kit push`), for the reason in README.md.
BEGIN;
ALTER TABLE "students" ADD COLUMN "calendar_token" text;
ALTER TABLE "students" ADD CONSTRAINT "students_calendar_token_unique" UNIQUE ("calendar_token");
ALTER TABLE "users" ADD COLUMN "calendar_token" text;
ALTER TABLE "users" ADD CONSTRAINT "users_calendar_token_unique" UNIQUE ("calendar_token");
ALTER TABLE "users" ADD COLUMN "calendar_include_plans" boolean DEFAULT true NOT NULL;
COMMIT;
