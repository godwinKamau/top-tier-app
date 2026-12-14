import { cache } from "react";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getParentByClerkId, linkParentByEmail, type Parent } from "@/lib/db/parents";

/**
 * How /family is guarded: the parent twin of lib/auth/student.ts, with the same
 * rule that only a *verified* primary email may claim a profile.
 */

export type ParentAccess =
  | { status: "signed-out" }
  | { status: "unlinked"; email: string | null }
  | { status: "parent"; parent: Parent };

export const getParentAccess = cache(async (): Promise<ParentAccess> => {
  const { userId } = await auth();
  if (!userId) return { status: "signed-out" };

  const linked = await getParentByClerkId(userId);
  if (linked) return { status: "parent", parent: linked };

  const user = await currentUser();
  const primary = user?.primaryEmailAddress;
  if (!primary || primary.verification?.status !== "verified") {
    return { status: "unlinked", email: primary?.emailAddress ?? null };
  }

  const claimed = await linkParentByEmail(primary.emailAddress, userId);
  return claimed
    ? { status: "parent", parent: claimed }
    : { status: "unlinked", email: primary.emailAddress };
});

/** For Server Actions. Returns the parent, whose `id` scopes every write. */
export async function requireParent(): Promise<Parent> {
  const access = await getParentAccess();
  if (access.status !== "parent") throw new Error("Not signed in as a parent.");
  return access.parent;
}
