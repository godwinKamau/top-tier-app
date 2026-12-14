import type { Metadata } from "next";
import { auth } from "@clerk/nextjs/server";
import { Plus } from "lucide-react";
import {
  ApplicationsTable,
  type ApplicationView,
} from "@/components/berfday/ApplicationsTable";
import { InviteForm, InviteStatus, type InviteView } from "@/components/berfday/InviteForm";
import { NotAuthorized } from "@/components/berfday/NotAuthorized";
import { getDashboardAccess } from "@/lib/auth/dashboard";
import { listApplicants } from "@/lib/db/applicants";
import {
  listInvitationsForApplicants,
  listStandaloneInvitations,
  type Invitation,
} from "@/lib/db/invitations";

export const metadata: Metadata = {
  title: "Applicants",
  // The gate stops a visitor reading the data; noindex stops the URL being
  // handed to people who would not otherwise know it exists.
  robots: { index: false, follow: false },
};

/**
 * Pinned rather than left to the server's locale. Both the timezone and the
 * locale are fixed so the rendered string does not depend on where the code
 * happens to be running, and the client is Chicago-based.
 */
const DATE_ZONE = "America/Chicago";

const fullFormat = new Intl.DateTimeFormat("en-US", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: DATE_ZONE,
});

const shortFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: DATE_ZONE,
});

const dayFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: DATE_ZONE,
});

function toInviteView(invite: Invitation): InviteView {
  const when =
    invite.status === "accepted" && invite.acceptedAt
      ? `joined ${dayFormat.format(invite.acceptedAt)}`
      : `sent ${dayFormat.format(invite.sentAt ?? invite.createdAt)}`;
  return {
    id: invite.id,
    role: invite.role,
    name: invite.name,
    email: invite.email,
    status: invite.status,
    when,
  };
}

export default async function ApplicantsPage() {
  const access = await getDashboardAccess();
  if (access.status === "signed-out") {
    // Sends them to /sign-in with a redirect back here once they are through.
    const { redirectToSignIn } = await auth();
    return redirectToSignIn();
  }
  if (access.status === "forbidden") return <NotAuthorized />;

  // Deliberately unguarded: an unreachable database should surface as the error
  // page, not as a dashboard that looks like nobody has applied.
  const rows = await listApplicants();
  const [applicantInvites, standaloneInvites] = await Promise.all([
    listInvitationsForApplicants(rows.map((r) => r.id)),
    listStandaloneInvitations(),
  ]);

  // Nullable columns are collapsed to "" here rather than in the table, so the
  // component never has to decide what a missing answer looks like.
  const applications: ApplicationView[] = rows.map((row) => ({
    id: row.id,
    parentName: row.parentName,
    email: row.parentEmail,
    phone: row.phone ?? "",
    studentName: row.studentName,
    grade: row.grade ?? "",
    challenge: row.challenge ?? "",
    message: row.message ?? "",
    stage: row.stage,
    confirmationSent: row.confirmationSent,
    receivedAt: fullFormat.format(row.createdAt),
    receivedAtShort: shortFormat.format(row.createdAt),
    invites: applicantInvites.filter((i) => i.applicantId === row.id).map(toInviteView),
  }));

  return (
    <main className="mx-auto w-full max-w-[1320px] px-4 pt-7 pb-20 sm:px-6">
      <div className="mb-5">
        <h1 className="font-[family-name:var(--font-playfair)] text-[1.625rem] font-bold text-ink">
          Applicants
        </h1>
        <p className="mt-1 text-[0.8125rem] font-medium text-subtle">
          {applications.length} submission{applications.length === 1 ? "" : "s"} from the apply
          form, newest first.
        </p>
      </div>

      <details className="group mb-6 max-w-3xl rounded-[9px] border-[1.5px] border-line bg-card open:shadow-[0_1px_2px_rgba(23,39,79,0.06)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-[0.8125rem] font-bold text-ink [&::-webkit-details-marker]:hidden">
          <span className="grid size-6 place-items-center rounded-md bg-ink text-gold-soft transition-transform duration-200 group-open:rotate-45">
            <Plus className="size-3.5" aria-hidden />
          </span>
          Invite someone to a portal
        </summary>
        <div className="border-t border-line px-4 pt-3 pb-4">
          <p className="text-[0.8125rem] text-subtle text-pretty">
            For families who didn&apos;t come through the apply form. To invite an applicant, open
            their row below instead, so the invite is kept with their application.
          </p>
          <InviteForm className="mt-4" />
          {standaloneInvites.length > 0 && (
            <div className="mt-5 border-t border-line pt-4">
              <h2 className="text-[0.6875rem] font-extrabold tracking-[0.12em] text-subtle uppercase">
                Recent invites
              </h2>
              <ul className="mt-2 grid gap-2.5">
                {standaloneInvites.map((invite) => (
                  <li key={invite.id}>
                    <InviteStatus invite={toInviteView(invite)} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>

      <ApplicationsTable rows={applications} />
    </main>
  );
}
