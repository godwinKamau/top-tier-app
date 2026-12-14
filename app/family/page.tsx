import { auth } from "@clerk/nextjs/server";
import { HeartHandshake } from "lucide-react";
import { NotAuthorized } from "@/components/berfday/NotAuthorized";
import { getParentAccess } from "@/lib/auth/parent";

/**
 * Placeholder. Parent accounts and linking are live; what a parent sees about
 * their student comes later.
 */
export default async function FamilyPage() {
  const access = await getParentAccess();
  if (access.status === "signed-out") {
    const { redirectToSignIn } = await auth();
    return redirectToSignIn();
  }
  if (access.status === "unlinked") {
    return (
      <NotAuthorized title="No family profile for this account.">
        {access.email ? (
          <>
            Nobody has invited <strong>{access.email}</strong> to the family portal yet. Ask your
            consultant to invite you with this email, then reload.
          </>
        ) : (
          <>Verify your email address, then reload. Profiles are matched by verified email.</>
        )}
      </NotAuthorized>
    );
  }

  const firstName = access.parent.name.trim().split(/\s+/)[0];

  return (
    <main className="mx-auto w-full max-w-[720px] flex-1 px-4 pt-10 pb-20 sm:px-6">
      <section className="rounded-[10px] border-[1.5px] border-t-[5px] border-gold bg-card px-6 py-8 shadow-[0_2px_10px_rgba(23,39,79,0.07)] sm:px-8">
        <HeartHandshake className="mb-4 size-8 text-gold" aria-hidden />
        <h1 className="font-[family-name:var(--font-playfair)] text-[1.625rem] font-bold text-ink">
          Welcome{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-2 max-w-prose text-[0.9375rem] leading-relaxed text-ink-soft text-pretty">
          Your family portal is set up. This is where you&apos;ll follow your student&apos;s weekly
          goals and progress. We&apos;re still building it, and your consultant will let you know
          when it&apos;s ready.
        </p>
      </section>
    </main>
  );
}
