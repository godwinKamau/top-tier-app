"use server";

import { requireDashboard } from "@/lib/auth/dashboard";
import { invalid, optionalText, runAction, text, type ActionResult } from "@/lib/actions";
import { createStudent } from "@/lib/db/students";
import { ensureStaffFeed, resetStaffFeed, setStaffFeedIncludePlans, type StaffFeed } from "@/lib/db/users";
import { feedAction, staffFeedUrl, type FeedResult } from "@/lib/calendar/feeds";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Creates the profile only. The student gets in through a portal invite sent from
 * /berfday/applicants to that email; their first /portal visit links the two.
 */
export async function createStudentAction(_prev: ActionResult, formData: FormData) {
  return runAction(async () => {
    const adminId = await requireDashboard();
    const name = text(formData, "name");
    const email = text(formData, "email");
    if (!name) invalid("Enter the student's name.");
    if (!EMAIL_PATTERN.test(email)) invalid("Enter the email the student will sign in with.");
    try {
      await createStudent({
        name,
        email,
        grade: optionalText(formData, "grade"),
        school: optionalText(formData, "school"),
        assignedConsultantId: adminId,
      });
    } catch (error) {
      // The unique constraint on email is the only expected failure here.
      if (isUniqueViolation(error)) {
        invalid("A student with that email already exists.");
      }
      throw error;
    }
  });
}

/** Postgres 23505. Drizzle wraps the driver's error, so the code may be on either. */
function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}

// ─── The admin's own all-students calendar link ──────────────────────────────
// Always the signed-in admin's: nothing here takes a user ID from the request.

const staffResult = (feed: StaffFeed) => ({ url: staffFeedUrl(feed.token), includePlans: feed.includePlans });

export async function getStaffFeedAction(): Promise<FeedResult> {
  return feedAction(async () => staffResult(await ensureStaffFeed(await requireDashboard())));
}

export async function resetStaffFeedAction(): Promise<FeedResult> {
  return feedAction(async () => staffResult(await resetStaffFeed(await requireDashboard())));
}

export async function setStaffIncludePlansAction(includePlans: boolean): Promise<FeedResult> {
  return feedAction(async () =>
    staffResult(await setStaffFeedIncludePlans(await requireDashboard(), includePlans === true))
  );
}
