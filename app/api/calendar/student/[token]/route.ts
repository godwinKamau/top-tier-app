import type { NextRequest } from "next/server";
import { assignmentToEvent, buildCalendar } from "@/lib/calendar/ics";
import { calendarResponse, feedNotFound, feedStart, tokenFromParam } from "@/lib/calendar/feeds";
import { listFeedAssignments } from "@/lib/db/assignments";
import { getStudentByCalendarToken } from "@/lib/db/students";
import { getBaseUrl } from "@/lib/email/resend";

/**
 * A student's assignments as a subscribable calendar. Public on purpose: calendar
 * apps fetch it with no session, so the secret token in the URL is the only
 * credential, and an unknown one gets a bare 404.
 */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/calendar/student/[token]">) {
  const student = await getStudentByCalendarToken(tokenFromParam((await ctx.params).token));
  if (!student) return feedNotFound();

  const base = getBaseUrl();
  const rows = await listFeedAssignments(student.id, feedStart());
  const events = rows.map((a) => assignmentToEvent(a, { url: `${base}/portal/assignments/${a.id}` }));
  return calendarResponse(buildCalendar({ name: "Top Tier assignments", events }), "assignments");
}
