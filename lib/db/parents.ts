import { and, eq, isNull } from "drizzle-orm";
import { requireDb as db } from "./index";
import { markInvitationAccepted } from "./invitations";
import { parents } from "./schema";
import { normalizeEmail } from "./students";

/** The parent twin of lib/db/students.ts: writes throw, and callers turn failures into messages. */

export type Parent = typeof parents.$inferSelect;

export async function getParentByClerkId(clerkUserId: string): Promise<Parent | null> {
  const [row] = await db().select().from(parents).where(eq(parents.clerkUserId, clerkUserId)).limit(1);
  return row ?? null;
}

export async function getParentByEmail(email: string): Promise<Parent | null> {
  const [row] = await db().select().from(parents).where(eq(parents.email, normalizeEmail(email))).limit(1);
  return row ?? null;
}

/**
 * Claims the profile whose email matches, only while no account has claimed it
 * — the same rule as linkStudentByEmail, for the same reason.
 */
export async function linkParentByEmail(email: string, clerkUserId: string): Promise<Parent | null> {
  const [row] = await db()
    .update(parents)
    .set({ clerkUserId })
    .where(and(eq(parents.email, normalizeEmail(email)), isNull(parents.clerkUserId)))
    .returning();
  if (row) await markInvitationAccepted({ parentId: row.id });
  return row ?? null;
}

export async function createParent(input: {
  name: string;
  email: string;
  applicantId: string | null;
}): Promise<Parent> {
  const [row] = await db()
    .insert(parents)
    .values({ ...input, email: normalizeEmail(input.email) })
    .returning();
  return row;
}
