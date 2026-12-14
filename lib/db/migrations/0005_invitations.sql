-- Portal invitations sent from /berfday/applicants, and the parent profile
-- they can create. Purely additive: two enums, two new tables.
--
-- Apply directly (not with `drizzle-kit push`), for the reason in README.md.
-- Run the two CREATE TYPE statements first, then the transaction.
CREATE TYPE "public"."invite_role" AS ENUM('student', 'parent');
CREATE TYPE "public"."invite_status" AS ENUM('pending', 'accepted', 'revoked');

BEGIN;

CREATE TABLE "parents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"clerk_user_id" text,
	"applicant_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parents_email_unique" UNIQUE("email"),
	CONSTRAINT "parents_clerk_user_id_unique" UNIQUE("clerk_user_id"),
	CONSTRAINT "parents_applicant_id_applicants_id_fk" FOREIGN KEY ("applicant_id")
		REFERENCES "public"."applicants"("id") ON DELETE set null
);

CREATE TABLE "invitations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"role" "invite_role" NOT NULL,
	"name" text NOT NULL,
	"status" "invite_status" DEFAULT 'pending' NOT NULL,
	"applicant_id" uuid,
	"student_id" uuid,
	"parent_id" uuid,
	"clerk_invitation_id" text,
	"invited_by" text,
	"sent_at" timestamp with time zone,
	"accepted_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "invitations_applicant_id_applicants_id_fk" FOREIGN KEY ("applicant_id")
		REFERENCES "public"."applicants"("id") ON DELETE set null,
	CONSTRAINT "invitations_student_id_students_id_fk" FOREIGN KEY ("student_id")
		REFERENCES "public"."students"("id") ON DELETE cascade,
	CONSTRAINT "invitations_parent_id_parents_id_fk" FOREIGN KEY ("parent_id")
		REFERENCES "public"."parents"("id") ON DELETE cascade,
	CONSTRAINT "invitations_invited_by_users_clerk_user_id_fk" FOREIGN KEY ("invited_by")
		REFERENCES "public"."users"("clerk_user_id") ON DELETE set null
);

CREATE INDEX "invitations_applicant_id_idx" ON "invitations" ("applicant_id");
-- One live invite per address: a second send must go through "Resend".
CREATE UNIQUE INDEX "invitations_pending_email_unique" ON "invitations" ("email") WHERE "status" = 'pending';

COMMIT;
