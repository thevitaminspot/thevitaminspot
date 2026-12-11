import Image from "next/image";
import { Suspense } from "react";
import { MailApp } from "@/components/mail/mail-app";
import { DynamicMarker } from "@/components/ui/dynamic-marker";
import { brand } from "@/lib/brand";
import { requireMailPage } from "@/lib/mail-access";
import { getMailDomain } from "@/lib/mailboxes";

export const instant = false;

export default function MailPage() {
  return (
    <>
      <DynamicMarker />
      <Suspense
        fallback={
          <div className="flex h-[100dvh] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] text-deep">
            <div className="flex size-14 items-center justify-center rounded-2xl border border-deep/10 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_32px_-22px_rgba(11,44,33,0.18)]">
              <Image
                src={brand.mark.src}
                alt=""
                width={32}
                height={32}
                className="size-8 animate-pulse object-contain"
              />
            </div>
            <p className="text-xs tracking-[0.18em] text-deep/55 uppercase">
              Opening Webmail…
            </p>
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
