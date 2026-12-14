import { and, desc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { requireDb as db } from "./index";
import { invitations } from "./schema";

/**
 * Portal invites sent from /berfday/applicants. Writes throw; the actions in
 * app/berfday/applicants/actions.ts turn failures into messages.
 *
 * Emails are stored lower-cased (callers pass them through normalizeEmail).
 */

export type Invitation = typeof invitations.$inferSelect;
export type InviteRole = Invitation["role"];

export async function getInvitation(id: string): Promise<Invitation | null> {
  const [row] = await db().select().from(invitations).where(eq(invitations.id, id)).limit(1);
  return row ?? null;
}

export async function getPendingInvitationByEmail(email: string): Promise<Invitation | null> {
  const [row] = await db()
    .select()
    .from(invitations)
    .where(and(eq(invitations.email, email), eq(invitations.status, "pending")))
    .limit(1);
  return row ?? null;
}

export async function insertInvitation(input: {
  email: string;
  role: InviteRole;
  name: string;
  applicantId: string | null;
  studentId: string | null;
  parentId: string | null;
  clerkInvitationId: string | null;
  invitedBy: string;
}): Promise<Invitation> {
  const [row] = await db()
    .insert(invitations)
    .values({ ...input, sentAt: new Date() })
    .returning();
  return row;
}

/** After a resend: the new Clerk invitation replaces the old one, and the clock restarts. */
export async function updateInvitationSent(id: string, clerkInvitationId: string | null): Promise<void> {
  await db()
    .update(invitations)
    .set({ clerkInvitationId, sentAt: new Date() })
    .where(eq(invitations.id, id));
}

export async function markInvitationRevoked(id: string): Promise<void> {
  await db()
    .update(invitations)
    .set({ status: "revoked" })
    .where(and(eq(invitations.id, id), eq(invitations.status, "pending")));
}

/**
 * Called when a profile is linked to its Clerk account. Never throws: the link
 * is what grants access, and a failure to update the invite's badge must not
 * turn a successful first sign-in into an error page.
 */
export async function markInvitationAccepted(
  target: { studentId: string } | { parentId: string }
): Promise<void> {
  try {
    const match =
      "studentId" in target
        ? eq(invitations.studentId, target.studentId)
        : eq(invitations.parentId, target.parentId);
    await db()
      .update(invitations)
      .set({ status: "accepted", acceptedAt: new Date() })
      .where(and(match, eq(invitations.status, "pending")));
  } catch (error) {
    console.error("Could not mark the invitation accepted", target, error);
  }
}

/** Every invitation for these applicants, newest first. */
export async function listInvitationsForApplicants(applicantIds: string[]): Promise<Invitation[]> {
  if (applicantIds.length === 0) return [];
  return db()
    .select()
    .from(invitations)
    .where(and(isNotNull(invitations.applicantId), inArray(invitations.applicantId, applicantIds)))
    .orderBy(desc(invitations.createdAt));
}

/** Invitations sent from the standalone form (no applicant), newest first. */
export async function listStandaloneInvitations(limit = 20): Promise<Invitation[]> {
  return db()
    .select()
    .from(invitations)
    .where(isNull(invitations.applicantId))
    .orderBy(desc(invitations.createdAt))
    .limit(limit);
}
