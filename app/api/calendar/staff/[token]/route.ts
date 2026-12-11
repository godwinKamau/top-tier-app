import type { NextRequest } from "next/server";
import { assignmentToEvent, buildCalendar } from "@/lib/calendar/ics";
import { calendarResponse, feedNotFound, feedStart, tokenFromParam } from "@/lib/calendar/feeds";
import { listAllFeedAssignments } from "@/lib/db/assignments";
import { getAdminByCalendarToken } from "@/lib/db/users";
import { getBaseUrl } from "@/lib/email/resend";

/**
 * Every student's assignments in one subscribable calendar, for staff. Public
 * like the student feed (the token is the credential), and it stops working as
 * soon as the token's owner is no longer an admin.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/calendar/staff/[token]">) {
  const admin = await getAdminByCalendarToken(tokenFromParam((await ctx.params).token));
  if (!admin) return feedNotFound();

  const base = getBaseUrl();
  const rows = await listAllFeedAssignments(feedStart(), { includePlans: admin.includePlans });
  const events = rows.map(({ assignment: a, studentName }) =>
    assignmentToEvent(a, {
      url: `${base}/berfday/students/${a.studentId}?tab=calendar`,
      studentName,
    })
  );
  return calendarResponse(buildCalendar({ name: "Top Tier — all students", events }), "all-students");
}
