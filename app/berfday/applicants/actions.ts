"use server";

import { requireDashboard } from "@/lib/auth/dashboard";
import { invalid, oneOf, optionalText, runAction, text, type ActionResult } from "@/lib/actions";
import { createPortalInvitation, revokePortalInvitation } from "@/lib/clerk/invitations";
import { getApplicant, logApplicantEvent, setApplicantStage } from "@/lib/db/applicants";
import {
  getInvitation,
  getPendingInvitationByEmail,
  insertInvitation,
  markInvitationRevoked,
  updateInvitationSent,
  type Invitation,
} from "@/lib/db/invitations";
import { createParent, getParentByEmail } from "@/lib/db/parents";
import { createStudent, getStudentByEmail, normalizeEmail } from "@/lib/db/students";
import { sendPortalInvite } from "@/lib/email/inviteEmail";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROLES = ["student", "parent"] as const;

/**
 * Invites a student or parent to their portal. Creates (or reuses an unclaimed)
 * profile, a Clerk invitation, and sends the branded email. From an applicant
 * row, a student invite also moves the applicant to `enrolled`.
 */
export async function inviteAction(_prev: ActionResult, formData: FormData) {
  return runAction(async () => {
    const adminId = await requireDashboard();
    const role = oneOf(formData, "role", ROLES);
    const name = text(formData, "name");
    const email = normalizeEmail(text(formData, "email"));
    const applicantId = optionalText(formData, "applicantId");
    if (!name) invalid(`Enter the ${role}'s name.`);
    if (!EMAIL_PATTERN.test(email)) invalid(`Enter the email the ${role} will sign in with.`);
    if (applicantId && !(await getApplicant(applicantId))) invalid("That applicant no longer exists.");

    if (await getPendingInvitationByEmail(email)) {
      invalid("That email already has a pending invite. Use Resend on it instead.");
    }

    // One address is one portal: a parent and a student cannot share an email.
    const [student, parent] = await Promise.all([getStudentByEmail(email), getParentByEmail(email)]);
    if (role === "student" && parent) invalid("That email belongs to a parent. Students need their own address.");
    if (role === "parent" && student) invalid("That email belongs to a student. Parents need their own address.");
    const profile = role === "student" ? student : parent;
    if (profile?.clerkUserId) invalid(`That ${role} already has portal access.`);

    let studentId: string | null = null;
    let parentId: string | null = null;
    try {
      if (role === "student") {
        studentId =
          student?.id ??
          (
            await createStudent({
              name,
              email,
              grade: optionalText(formData, "grade"),
              school: null,
              assignedConsultantId: adminId,
            })
          ).id;
      } else {
        parentId = parent?.id ?? (await createParent({ name, email, applicantId })).id;
      }
    } catch (error) {
      if (isUniqueViolation(error)) invalid(`A ${role} with that email was just added. Reload and try again.`);
      throw error;
    }

    const portal = await createPortalInvitation(email, role);
    let invitation: Invitation;
    try {
      invitation = await insertInvitation({
        email,
        role,
        name,
        applicantId,
        studentId,
        parentId,
        clerkInvitationId: portal.kind === "invitation" ? portal.clerkInvitationId : null,
        invitedBy: adminId,
      });
    } catch (error) {
      if (portal.kind === "invitation") await revokePortalInvitation(portal.clerkInvitationId);
      if (isUniqueViolation(error)) invalid("That email already has a pending invite. Use Resend on it instead.");
      throw error;
    }

    if (applicantId) {
      await logApplicantEvent(applicantId, "invite_sent", adminId, { role, email, invitationId: invitation.id });
      if (role === "student") await setApplicantStage(applicantId, "enrolled", adminId);
    }

    const sent = await sendPortalInvite({
      to: email,
      applicantId,
      role,
      name,
      url: portal.url,
      existingAccount: portal.kind === "existing-account",
    });
    if (!sent.ok) invalid(`${sent.error} The invite was saved, so you can Resend it.`);
  });
}

/** A fresh Clerk invitation and a new email. The old link stops working. */
export async function resendInviteAction(_prev: ActionResult, formData: FormData) {
  return runAction(async () => {
    const adminId = await requireDashboard();
    const invitation = await pendingInvitation(formData);

    if (invitation.clerkInvitationId) await revokePortalInvitation(invitation.clerkInvitationId);
    const portal = await createPortalInvitation(invitation.email, invitation.role);
    await updateInvitationSent(invitation.id, portal.kind === "invitation" ? portal.clerkInvitationId : null);
    if (invitation.applicantId) {
      await logApplicantEvent(invitation.applicantId, "invite_resent", adminId, {
        role: invitation.role,
        email: invitation.email,
        invitationId: invitation.id,
      });
    }

    const sent = await sendPortalInvite({
      to: invitation.email,
      applicantId: invitation.applicantId,
      role: invitation.role,
      name: invitation.name,
      url: portal.url,
      existingAccount: portal.kind === "existing-account",
    });
    if (!sent.ok) invalid(sent.error);
  });
}

/** Withdraws a pending invite. The profile stays, so a later invite reuses it. */
export async function revokeInviteAction(_prev: ActionResult, formData: FormData) {
  return runAction(async () => {
    const adminId = await requireDashboard();
    const invitation = await pendingInvitation(formData);

    if (invitation.clerkInvitationId) await revokePortalInvitation(invitation.clerkInvitationId);
    await markInvitationRevoked(invitation.id);
    if (invitation.applicantId) {
      await logApplicantEvent(invitation.applicantId, "invite_revoked", adminId, {
        role: invitation.role,
        email: invitation.email,
        invitationId: invitation.id,
      });
    }
  });
}

async function pendingInvitation(formData: FormData): Promise<Invitation> {
  const id = text(formData, "invitationId");
  const invitation = id ? await getInvitation(id) : null;
  if (!invitation) invalid("That invite no longer exists. Reload the page.");
  if (invitation.status !== "pending") invalid(`That invite was already ${invitation.status}.`);
  return invitation;
}

/** Postgres 23505. Drizzle wraps the driver's error, so the code may be on either. */
function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; cause?: { code?: string } } | null;
  return e?.code === "23505" || e?.cause?.code === "23505";
}
