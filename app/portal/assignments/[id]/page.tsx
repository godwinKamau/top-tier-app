import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Pencil, Undo2 } from "lucide-react";
import { ActionForm } from "@/components/goals/ActionForm";
import { assignmentState } from "@/components/planner/AssignmentChip";
import { AssignmentPage } from "@/components/planner/AssignmentPage";
import { Button, buttonVariants } from "@/components/ui/button";
import { getStudentAssignment, type Assignment } from "@/lib/db/assignments";
import { safeReturnPath } from "@/lib/planner/calendar";
import { UUID } from "@/lib/planner/input";
import { cn } from "@/lib/utils";
import { formatDayLabel, PROGRAM_ZONE, todayInProgram } from "@/lib/week";
import { setAssignmentDoneAction } from "../../actions";
import { gatePortal } from "../../gate";

export const metadata: Metadata = { title: "Assignment" };

const doneFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: PROGRAM_ZONE,
});

/** "Today", "Tomorrow", "In 3 days", "2 days ago", counted in Chicago calendar days. */
function relativeDay(date: string, today: string): string {
  const days = (Date.parse(date) - Date.parse(today)) / 86_400_000;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/**
 * Everything about one entry, and the place to check it off. Any entry opens
 * here, the consultant's included; only the student's own link on to editing.
 */
export default async function AssignmentDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ return?: string }>;
}) {
  const gate = await gatePortal();
  if (!gate.ok) return gate.denied;
  const { student } = gate;

  const { id } = await params;
  // Checked before querying: Postgres rejects a malformed uuid with an error.
  if (!UUID.test(id)) notFound();
  const assignment = await getStudentAssignment(id, student.id);
  if (!assignment) notFound();
  const returnTo = safeReturnPath((await searchParams).return);
  const today = todayInProgram();
  const { done, overdue } = assignmentState(assignment, today, true);
  const own = assignment.author === "student";

  return (
    <AssignmentPage
      title={assignment.title}
      subtitle={`${assignment.className} · ${own ? "Added by you" : "Assigned by your consultant"}`}
      backHref={returnTo}
    >
      <dl className="grid gap-px overflow-hidden rounded-lg border-[1.5px] border-line bg-line sm:grid-cols-2">
        <div className="grid gap-0.5 bg-ivory px-4 py-3">
          <dt className="text-xs font-bold text-subtle">{assignment.kind === "due" ? "Due" : "Planned for"}</dt>
          <dd className="text-[0.9375rem] font-bold text-ink">
            {formatDayLabel(assignment.date, "EEEE, MMMM d")}
            <span className="block text-[0.8125rem] font-semibold text-subtle">
              {relativeDay(assignment.date, today)}
            </span>
          </dd>
        </div>
        <div className="grid gap-0.5 bg-ivory px-4 py-3">
          <dt className="text-xs font-bold text-subtle">Status</dt>
          <dd>
            <Status assignment={assignment} done={done} overdue={overdue} />
          </dd>
        </div>
      </dl>

      <section aria-labelledby="notes-heading" className="grid gap-1.5">
        <h2 id="notes-heading" className="text-sm font-bold text-ink">
          Notes
        </h2>
        {assignment.notes ? (
          <p className="max-w-[65ch] text-[0.9375rem] leading-relaxed whitespace-pre-wrap wrap-anywhere text-ink">
            {assignment.notes}
          </p>
        ) : (
          <p className="text-sm text-subtle">No notes for this one.</p>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <ActionForm action={setAssignmentDoneAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="id" value={assignment.id} />
          <input type="hidden" name="done" value={done ? "false" : "true"} />
          <Button type="submit" variant={done ? "line" : "ink"} size="portal">
            {done ? <Undo2 aria-hidden /> : <Check aria-hidden />}
            {done ? "Mark not done" : "Mark done"}
          </Button>
        </ActionForm>
        {own ? (
          <Link
            href={`/portal/assignments/${assignment.id}/edit?return=${encodeURIComponent(returnTo)}`}
            className={buttonVariants({ variant: "line", size: "portal" })}
          >
            <Pencil aria-hidden /> Edit
          </Link>
        ) : (
          <p className="text-xs text-subtle">Your consultant set this one, so only they can change it.</p>
        )}
      </div>
    </AssignmentPage>
  );
}

function Status({ assignment: a, done, overdue }: { assignment: Assignment; done: boolean; overdue: boolean }) {
  const [label, detail, tone] = done
    ? ["Done", `Checked off ${doneFormat.format(a.completedAt!)}`, "bg-done-wash text-done"]
    : overdue
      ? ["Overdue", "The due date has passed. Check it off once it's turned in.", "bg-[#fbefeb] text-[#7a3327]"]
      : ["Not done yet", undefined, "bg-gold-wash text-gold-deep"];
  return (
    <>
      <span className={cn("inline-flex items-center gap-1 rounded px-2 py-0.5 text-[0.8125rem] font-bold", tone)}>
        {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
        {label}
      </span>
      {detail && <span className="mt-1 block text-[0.8125rem] font-medium text-subtle">{detail}</span>}
    </>
  );
}
