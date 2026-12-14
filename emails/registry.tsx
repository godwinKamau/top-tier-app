import type { ReactElement } from "react";
import ApplicationReceivedEmail from "./ApplicationReceivedEmail";
import AssignmentCreatedEmail from "./AssignmentCreatedEmail";
import PortalInviteEmail from "./PortalInviteEmail";

/** Adding a template is one line here; the preview route needs no change. */
export const emailPreviews: Record<string, () => ReactElement> = {
  "application-received": () => (
    <ApplicationReceivedEmail {...ApplicationReceivedEmail.PreviewProps} />
  ),
  "assignment-created": () => <AssignmentCreatedEmail {...AssignmentCreatedEmail.PreviewProps} />,
  "portal-invite": () => <PortalInviteEmail {...PortalInviteEmail.PreviewProps} />,
  "portal-invite-parent": () => (
    <PortalInviteEmail {...PortalInviteEmail.PreviewProps} role="parent" name="Dana Johnson" />
  ),
};
