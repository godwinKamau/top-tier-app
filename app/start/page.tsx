import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { NotAuthorized } from "@/components/berfday/NotAuthorized";
import { getDashboardAccess } from "@/lib/auth/dashboard";
import { getParentAccess } from "@/lib/auth/parent";
import { getStudentAccess } from "@/lib/auth/student";

export const metadata: Metadata = {
  title: "Signing you in",
  robots: { index: false, follow: false },
};

/**
 * Where Clerk sends everyone after sign-in or sign-up: one stop that knows which
 * area an account belongs to. Checking the student and parent gates here also
 * performs their first-visit email linking, which is what marks an invite accepted.
 */
export default async function StartPage() {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();

  if ((await getDashboardAccess()).status === "admin") redirect("/berfday");
  if ((await getStudentAccess()).status === "student") redirect("/portal");
  if ((await getParentAccess()).status === "parent") redirect("/family");

  return (
    <NotAuthorized title="No portal for this account yet.">
      Your account isn&apos;t linked to a student or family profile. If you were invited, sign in
      with the email address the invite was sent to, or ask your consultant to send it again.
    </NotAuthorized>
  );
}
