import type { Metadata } from "next";
import { PortalHeader } from "@/components/portal/PortalHeader";
import { getParentAccess } from "@/lib/auth/parent";

export const metadata: Metadata = {
  title: { default: "Family portal", template: "%s · Top-Tier Scholar Systems" },
  robots: { index: false, follow: false },
};

/** The parent's shell. Like /portal, only a linked parent gets the header; the page checks access itself. */
export default async function FamilyLayout({ children }: { children: React.ReactNode }) {
  const access = await getParentAccess();
  return (
    <div className="portal-root flex min-h-dvh flex-col">
      {access.status === "parent" && (
        <PortalHeader
          area="FAMILY PORTAL"
          tabsLabel="Family portal"
          userName={access.parent.name}
          userRole="Parent"
          tabs={[{ href: "/family", label: "Home", exact: true }]}
        />
      )}
      {children}
    </div>
  );
}
