import PortalInviteEmail, { portalInviteSubject, type PortalInviteEmailProps } from "@/emails/PortalInviteEmail";
import { recordEmailSend } from "@/lib/db/applicants";
import { renderEmail } from "./render";
import { FROM, getBaseUrl, getResend } from "./resend";

export type InviteSendResult = { ok: true } | { ok: false; error: string };

/**
 * Sends a portal invite and logs it to email_sends. Unlike the assignment email
 * this reports failure to the caller: the admin is waiting on the result, and an
 * invite that silently never arrived leaves a family locked out.
 */
export async function sendPortalInvite(input: {
  to: string;
  applicantId: string | null;
} & Omit<PortalInviteEmailProps, "baseUrl">): Promise<InviteSendResult> {
  const { to, applicantId, ...props } = input;
  const subject = portalInviteSubject(props.role);
  const resend = getResend();
  if (!resend) {
    const error = "RESEND_API_KEY is not set, so the invite email could not be sent.";
    await recordEmailSend({ applicantId, toAddress: to, subject, outcome: { status: "failed", error } });
    return { ok: false, error };
  }

  try {
    const { html, text } = await renderEmail(<PortalInviteEmail {...props} baseUrl={getBaseUrl()} />);
    const { data, error } = await resend.emails.send({ from: FROM, to, subject, html, text });
    if (error) {
      await recordEmailSend({ applicantId, toAddress: to, subject, outcome: { status: "failed", error: error.message } });
      return { ok: false, error: `The invite email failed: ${error.message}` };
    }
    await recordEmailSend({
      applicantId,
      toAddress: to,
      subject,
      outcome: { status: "sent", resendId: data?.id ?? null, renderedHtml: html },
    });
    return { ok: true };
  } catch (error) {
    console.error("Invite email failed", error);
    const message = error instanceof Error ? error.message : String(error);
    await recordEmailSend({ applicantId, toAddress: to, subject, outcome: { status: "failed", error: message } });
    return { ok: false, error: "The invite email could not be sent. Try Resend." };
  }
}
