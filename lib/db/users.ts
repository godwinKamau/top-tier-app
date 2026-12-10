import { and, eq, isNull } from "drizzle-orm";
import { newCalendarToken } from "@/lib/calendar/ics";
import { requireDb as db } from "./index";
import { users } from "./schema";

/**
 * Staff calendar feed settings. Role checks for /berfday stay in
 * lib/auth/dashboard.ts; this only stores the feed's token and its one option.
 */

export type StaffFeed = { token: string; includePlans: boolean };

/**
 * The feed owner, only while they are still an admin: demoting someone turns
 * their feed off without anyone having to remember to reset it.
 */
export async function getAdminByCalendarToken(
  token: string
): Promise<{ clerkUserId: string; includePlans: boolean } | null> {
  if (!token) return null;
  const [row] = await db()
    .select({ clerkUserId: users.clerkUserId, includePlans: users.calendarIncludePlans })
    .from(users)
    .where(and(eq(users.calendarToken, token), eq(users.role, "admin")))
    .limit(1);
  return row ?? null;
}

/** Created on first use, and set only while still null (see ensureStudentCalendarToken). */
export async function ensureStaffFeed(clerkUserId: string): Promise<StaffFeed> {
  await db()
    .update(users)
    .set({ calendarToken: newCalendarToken() })
    .where(and(eq(users.clerkUserId, clerkUserId), isNull(users.calendarToken)));
  return readStaffFeed(clerkUserId);
}

export async function resetStaffFeed(clerkUserId: string): Promise<StaffFeed> {
  await db().update(users).set({ calendarToken: newCalendarToken() }).where(eq(users.clerkUserId, clerkUserId));
  return readStaffFeed(clerkUserId);
}

export async function setStaffFeedIncludePlans(clerkUserId: string, includePlans: boolean): Promise<StaffFeed> {
  await db().update(users).set({ calendarIncludePlans: includePlans }).where(eq(users.clerkUserId, clerkUserId));
  return readStaffFeed(clerkUserId);
}

async function readStaffFeed(clerkUserId: string): Promise<StaffFeed> {
  const [row] = await db()
    .select({ token: users.calendarToken, includePlans: users.calendarIncludePlans })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);
  if (!row?.token) throw new Error(`No staff user ${clerkUserId} with a calendar link.`);
  return { token: row.token, includePlans: row.includePlans };
}
