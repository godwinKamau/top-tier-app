"use client";

import { useId, useState } from "react";
import { Send } from "lucide-react";
import { inviteAction, resendInviteAction, revokeInviteAction } from "@/app/berfday/applicants/actions";
import { ActionForm } from "@/components/goals/ActionForm";
import { Pill, type PillTone } from "@/components/portal/Pill";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type InviteRole = "student" | "parent";

/** An invitation pre-formatted on the server, for the same hydration reason as ApplicationView. */
export type InviteView = {
  id: string;
  role: InviteRole;
  name: string;
  email: string;
  status: "pending" | "accepted" | "revoked";
  /** e.g. "sent Dec 13" or "joined Dec 14". */
  when: string;
};

/**
 * Sends a portal invite. Standalone it lets the admin pick the role; inside an
 * applicant row the role is fixed and the fields come pre-filled.
 */
export function InviteForm({
  role: fixedRole,
  applicantId,
  defaults,
  submitLabel,
  className,
}: {
  role?: InviteRole;
  applicantId?: string;
  defaults?: { name?: string; email?: string; grade?: string };
  submitLabel?: string;
  className?: string;
}) {
  const [chosen, setChosen] = useState<InviteRole>("parent");
  const role = fixedRole ?? chosen;
  const id = useId();
  // A remount after success clears the fields for the next invite.
  const [formKey, setFormKey] = useState(0);

  return (
    <ActionForm
      key={formKey}
      action={inviteAction}
      onSuccess={() => setFormKey((k) => k + 1)}
      className={cn("flex flex-col gap-3", className)}
    >
      <input type="hidden" name="role" value={role} />
      {applicantId && <input type="hidden" name="applicantId" value={applicantId} />}

      <div className="grid gap-3 sm:grid-cols-2">
        {!fixedRole && (
          <fieldset className="sm:col-span-2">
            <legend className="mb-1.5 text-sm font-medium text-ink">Invite as</legend>
            <div className="inline-flex rounded-lg border border-line bg-ivory p-0.5" role="radiogroup">
              {(["parent", "student"] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  role="radio"
                  aria-checked={role === r}
                  onClick={() => setChosen(r)}
                  className={cn(
                    "rounded-md px-3 py-1 text-sm font-semibold capitalize transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                    role === r ? "bg-ink text-gold-soft" : "text-subtle hover:text-ink"
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
          </fieldset>
        )}

        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-name`}>{role === "student" ? "Student name" : "Parent name"}</Label>
          <Input id={`${id}-name`} name="name" required autoComplete="off" defaultValue={defaults?.name} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`${id}-email`}>Email</Label>
          <Input
            id={`${id}-email`}
            name="email"
            type="email"
            required
            autoComplete="off"
            defaultValue={defaults?.email}
            placeholder={role === "student" ? "The student's own email" : undefined}
          />
        </div>
        {role === "student" && (
          <div className="grid gap-1.5">
            <Label htmlFor={`${id}-grade`}>Grade</Label>
            <Input id={`${id}-grade`} name="grade" placeholder="e.g. 10th" defaultValue={defaults?.grade} />
          </div>
        )}
      </div>

      {/* mt-auto pins the button to the card's bottom edge when side-by-side forms differ in height. */}
      <div className="mt-auto flex">
        <Button type="submit" variant="ink" size="portal">
          <Send aria-hidden /> {submitLabel ?? `Send ${role} invite`}
        </Button>
      </div>
    </ActionForm>
  );
}

const STATUS_TONE: Record<InviteView["status"], PillTone> = {
  pending: "gold",
  accepted: "done",
  revoked: "muted",
};

/** One invite's state, with Resend / Revoke while it is still pending. */
export function InviteStatus({ invite }: { invite: InviteView }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <Pill tone={STATUS_TONE[invite.status]}>{invite.status === "accepted" ? "joined" : invite.status}</Pill>
      <span className="text-sm text-ink-soft">
        <span className="font-semibold text-ink">{invite.name}</span> · {invite.email}
        <span className="text-subtle"> · {invite.when}</span>
      </span>
      {invite.status === "pending" && (
        <div className="flex flex-wrap gap-2">
          <ActionForm action={resendInviteAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="invitationId" value={invite.id} />
            <Button type="submit" variant="line" size="portal-sm">
              Resend
            </Button>
          </ActionForm>
          <ActionForm action={revokeInviteAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="invitationId" value={invite.id} />
            <Button type="submit" variant="line" size="portal-sm">
              Revoke
            </Button>
          </ActionForm>
        </div>
      )}
    </div>
  );
}
