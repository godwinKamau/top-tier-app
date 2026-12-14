import { clerkClient } from "@clerk/nextjs/server";
import { getBaseUrl } from "@/lib/email/resend";
import type { InviteRole } from "@/lib/db/invitations";

/**
 * The only place the app talks to Clerk's invitation API.
 *
 * Sign-up is invite-only in the Clerk instance, so a new person needs a Clerk
 * invitation to create an account. It is created with `notify: false` because
 * the app sends its own branded email carrying the invitation's URL.
 *
 * Someone who already has a Clerk account cannot be invited (Clerk refuses), and
 * does not need to be: their portal links by verified email on the next sign-in,
 * so they get a sign-in link instead.
 */

export type PortalInvitation =
  | { kind: "invitation"; clerkInvitationId: string; url: string }
  | { kind: "existing-account"; url: string };

export async function createPortalInvitation(email: string, role: InviteRole): Promise<PortalInvitation> {
  const client = await clerkClient();
  const base = getBaseUrl();

  const existing = await client.users.getUserList({ emailAddress: [email], limit: 1 });
  if (existing.data.length > 0) {
    return { kind: "existing-account", url: `${base}/sign-in?redirect_url=${encodeURIComponent(`${base}/start`)}` };
  }

  const invitation = await client.invitations.createInvitation({
    emailAddress: email,
    notify: false,
    // Replaces a stale pending Clerk invite for the same address (one sent by
    // hand from the Clerk dashboard, say) instead of refusing.
    ignoreExisting: true,
    redirectUrl: `${base}/sign-up`,
    publicMetadata: { portalRole: role },
  });
  if (!invitation.url) throw new Error(`Clerk returned invitation ${invitation.id} without a URL.`);
  return { kind: "invitation", clerkInvitationId: invitation.id, url: invitation.url };
}

/** Revokes a Clerk invitation. Already accepted or revoked is not an error worth surfacing. */
export async function revokePortalInvitation(clerkInvitationId: string): Promise<void> {
  const client = await clerkClient();
  try {
    await client.invitations.revokeInvitation(clerkInvitationId);
  } catch (error) {
    console.warn(`Could not revoke Clerk invitation ${clerkInvitationId}`, error);
  }
}
