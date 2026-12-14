import { and, asc, eq, isNull } from "drizzle-orm";
import { requireDb as db } from "./index";
import { newCalendarToken } from "@/lib/calendar/ics";
import { markInvitationAccepted } from "./invitations";
import { students } from "./schema";

/**
 * Unlike lib/db/applicants.ts, writes here throw. The applicant path swallows
 * errors because a family on the public form must always get their
 * confirmation; these are called from staff and student actions, which catch
 * and turn the failure into a message the person can act on.
 */

export type Student = typeof students.$inferSelect;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function listStudents(): Promise<Student[]> {
  return db().select().from(students).orderBy(asc(students.name));
}

export async function getStudent(id: string): Promise<Student | null> {
  const [row] = await db().select().from(students).where(eq(students.id, id)).limit(1);
  return row ?? null;
}

export async function getStudentByClerkId(clerkUserId: string): Promise<Student | null> {
  const [row] = await db()
    .select()
    .from(students)
    .where(eq(students.clerkUserId, clerkUserId))
    .limit(1);
  return row ?? null;
}

/**
 * Claims the profile whose email matches, but only if no account has claimed it
 * yet: a second Clerk account with the same address (deleted and re-invited, say)
 * cannot silently take over a profile that is already linked. That case needs a
 * staff member to clear `clerk_user_id` by hand.
 */
export async function linkStudentByEmail(
  email: string,
  clerkUserId: string
): Promise<Student | null> {
  const [row] = await db()
    .update(students)
    .set({ clerkUserId })
    .where(and(eq(students.email, normalizeEmail(email)), isNull(students.clerkUserId)))
    .returning();
  if (row) await markInvitationAccepted({ studentId: row.id });
  return row ?? null;
}

export async function getStudentByEmail(email: string): Promise<Student | null> {
  const [row] = await db().select().from(students).where(eq(students.email, normalizeEmail(email))).limit(1);
  return row ?? null;
}

export async function createStudent(input: {
  name: string;
  email: string;
  grade: string | null;
  school: string | null;
  assignedConsultantId: string | null;
}): Promise<Student> {
  const [row] = await db()
    .insert(students)
    .values({ ...input, email: normalizeEmail(input.email) })
    .returning();
  return row;
}

// ─── Calendar feed token ─────────────────────────────────────────────────────
// The token in /api/calendar/student/<token> is the feed's only credential.

export async function getStudentByCalendarToken(token: string): Promise<Student | null> {
  if (!token) return null;
  const [row] = await db().select().from(students).where(eq(students.calendarToken, token)).limit(1);
  return row ?? null;
}

/**
 * The student's token, created on first use. Set only while still null, so two
 * panels opened at once can't hand out different links; the loser re-reads.
 */
export async function ensureStudentCalendarToken(id: string): Promise<string> {
  const [set] = await db()
    .update(students)
    .set({ calendarToken: newCalendarToken() })
    .where(and(eq(students.id, id), isNull(students.calendarToken)))
    .returning({ token: students.calendarToken });
  if (set?.token) return set.token;
  const [row] = await db()
    .select({ token: students.calendarToken })
    .from(students)
    .where(eq(students.id, id))
    .limit(1);
  if (!row?.token) throw new Error(`No student ${id} to give a calendar link to.`);
  return row.token;
}

/** Replaces the token, so the old link stops working at once. */
export async function resetStudentCalendarToken(id: string): Promise<string> {
  const token = newCalendarToken();
  const rows = await db()
    .update(students)
    .set({ calendarToken: token })
    .where(eq(students.id, id))
    .returning({ id: students.id });
  if (rows.length === 0) throw new Error(`No student ${id} to reset a calendar link for.`);
  return token;
}
