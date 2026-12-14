import { Button, Heading, Section, Text } from "@react-email/components";
import { content } from "@/lib/content";
import { EmailLayout } from "./_components/EmailLayout";
import { emailColors, emailFonts, emailText } from "./theme";

export type PortalInviteEmailProps = {
  role: "student" | "parent";
  name: string;
  /** The Clerk invitation URL, or a sign-in link for someone who already has an account. */
  url: string;
  /** True when `url` is a sign-in link rather than a sign-up invitation. */
  existingAccount: boolean;
  baseUrl: string;
};

export function portalInviteSubject(role: PortalInviteEmailProps["role"]): string {
  return role === "student"
    ? `Your ${content.brand.name} student portal is ready`
    : `You're invited to the ${content.brand.name} family portal`;
}

/** Sent from /berfday/applicants to give a student or parent access to their portal. */
export default function PortalInviteEmail({ role, name, url, existingAccount, baseUrl }: PortalInviteEmailProps) {
  const firstName = name.trim().split(/\s+/)[0];
  const greeting = firstName ? `Hi ${firstName},` : "Hi,";
  const intro =
    role === "student"
      ? "your consultant has set up your student portal. It's where you'll find your weekly S.O.A.R. goals, plan your assignments, and track your focus time."
      : "you've been invited to the family portal, where you'll be able to follow your student's progress with us.";
  const action = existingAccount
    ? "Sign in with this email address and your portal will be ready."
    : "Create your account with this email address to get started. The link is yours alone, so please don't forward it.";

  return (
    <EmailLayout
      title={role === "student" ? "Your student portal" : "Your family portal"}
      preview={role === "student" ? "Your student portal is ready." : "You're invited to the family portal."}
      baseUrl={baseUrl}
      brandName={content.brand.name}
      footerCopyright={content.footer.copyright}
      footerContact={{
        location: content.footer.location,
        email: content.brand.email,
        phone: content.brand.phone,
      }}
    >
      <Heading as="h1" style={emailText.h1}>
        {role === "student" ? "Your student portal is ready" : "Welcome to the family portal"}
      </Heading>
      <Text style={emailText.lead}>{`${greeting} ${intro}`}</Text>
      <Text style={emailText.body}>{action}</Text>

      <Section style={{ marginTop: "24px" }}>
        <Button
          href={url}
          style={{
            backgroundColor: emailColors.navy,
            color: emailColors.goldLight,
            fontFamily: emailFonts.body,
            fontSize: "14px",
            fontWeight: 700,
            borderRadius: "6px",
            padding: "12px 20px",
            textDecoration: "none",
          }}
        >
          {existingAccount ? "Sign in" : "Create my account"}
        </Button>
      </Section>
    </EmailLayout>
  );
}

/** Fixture for the dev preview route. */
PortalInviteEmail.PreviewProps = {
  role: "student",
  name: "Zion Johnson",
  url: "http://localhost:3000/sign-up?__clerk_ticket=preview",
  existingAccount: false,
  baseUrl: "http://localhost:3000",
} satisfies PortalInviteEmailProps;
