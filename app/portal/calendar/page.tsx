import type { Metadata } from "next";
import { SubscribePanel } from "@/components/calendar/SubscribePanel";
import { CalendarShell } from "@/components/planner/CalendarShell";
import { MonthCalendar } from "@/components/planner/MonthCalendar";
import { WeekPlanner } from "@/components/planner/WeekPlanner";
import { listAssignments } from "@/lib/db/assignments";
import {
  calendarFrame,
  calendarLinks,
  resolveCalendar,
  studentAssignmentHref,
  type CalendarQuery,
  type CalendarState,
} from "@/lib/planner/calendar";
import { currentMonth, currentWeek, todayInProgram } from "@/lib/week";
import { getCalendarFeedAction, resetCalendarFeedAction } from "../actions";
import { gatePortal } from "../gate";

export const metadata: Metadata = { title: "Calendar" };

/** Only what differs from the defaults goes in the URL. */
function calendarHref(state: CalendarState): string {
  const p = new URLSearchParams();
  if (state.view === "week") {
    p.set("view", "week");
    if (state.week !== currentWeek()) p.set("week", state.week);
  } else if (state.month !== currentMonth()) {
    p.set("month", state.month);
  }
  const qs = p.toString();
  return `/portal/calendar${qs ? `?${qs}` : ""}`;
}

export default async function CalendarPage({ searchParams }: { searchParams: Promise<CalendarQuery> }) {
  const gate = await gatePortal();
  if (!gate.ok) return gate.denied;
  const { student } = gate;

  const state = resolveCalendar(await searchParams);
  const frame = calendarFrame(state);
  const links = calendarLinks(state, calendarHref);
  const here = calendarHref(state);
  const back = encodeURIComponent(here);
  const today = todayInProgram();
  const assignments = await listAssignments(student.id, frame.from, frame.to);

  return (
    <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pt-7 pb-20 sm:px-6">
      <CalendarShell
        title={frame.title}
        view={state.view}
        {...links}
        addHref={`/portal/assignments/new?return=${back}`}
        actions={
          <SubscribePanel
            label="Add to my calendar"
            intro="Subscribe once and your assignments show up in the calendar app you already use, and stay up to date as they change."
            load={getCalendarFeedAction}
            reset={resetCalendarFeedAction}
          />
        }
      >
        {state.view === "month" ? (
          <MonthCalendar
            days={frame.monthDays}
            assignments={assignments}
            today={today}
            weekHref={links.weekOf}
            newHref={(date) => `/portal/assignments/new?date=${date}&return=${back}`}
            openHref={(a) => studentAssignmentHref(a, here)}
          />
        ) : (
          <WeekPlanner
            days={frame.weekDays}
            assignments={assignments}
            mode="student"
            layout="list"
            today={today}
            openHref={(a) => studentAssignmentHref(a, here)}
            showOverdue
          />
        )}
      </CalendarShell>
    </main>
  );
}
