import { Suspense } from "react";
import { MailApp } from "@/components/mail/mail-app";
import { DynamicMarker } from "@/components/ui/dynamic-marker";
import { requireMailPage } from "@/lib/mail-access";
import { getMailDomain } from "@/lib/mailboxes";

export const instant = false;

export default function MailPage() {
  return (
    <>
      <DynamicMarker />
      <Suspense
        fallback={
          <div className="flex h-[100dvh] items-center justify-center bg-cream text-sm text-deep/60">
            Opening Vitamin Spot Mail…
          </div>
        }
      >
        <AuthedMailPage />
      </Suspense>
    </>
  );
}

async function AuthedMailPage() {
  const { user, mailboxes } = await requireMailPage();
  const domain = getMailDomain();

  return (
    <MailApp
      initialMailboxes={mailboxes}
      userEmail={user.email}
      isAdmin={user.isAdmin}
      domain={domain}
    />
  );
}
