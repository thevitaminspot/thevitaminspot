import Link from "next/link";
import { Suspense } from "react";
import { MailboxManager } from "@/components/mail/mailbox-manager";
import { DynamicMarker } from "@/components/ui/dynamic-marker";
import { requireMailManagePage } from "@/lib/mail-access";
import { getMailDomain } from "@/lib/mailboxes";

export const metadata = { title: "Mailboxes" };
export const instant = false;

export default function MailManagePage() {
  return (
    <>
      <DynamicMarker />
      <Suspense
        fallback={
          <div className="flex min-h-[100dvh] items-center justify-center bg-cream text-sm text-deep/60">
            Loading mailboxes…
          </div>
        }
      >
        <AuthedMailManagePage />
      </Suspense>
    </>
  );
}

async function AuthedMailManagePage() {
  const user = await requireMailManagePage();
  const domain = getMailDomain();

  return (
    <main className="min-h-[100dvh] bg-cream px-5 py-10 text-deep md:px-8">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-deep/10 pb-6">
          <div>
            <p className="text-[11px] font-medium tracking-[0.22em] text-deep/55 uppercase">
              Webmail · Admin
            </p>
            <h1 className="font-display mt-2 text-4xl text-deep">Mailboxes</h1>
            <p className="mt-2 text-sm text-deep/65">
              Create addresses on @{domain} and assign them to team members. Signed in as{" "}
              <span className="font-medium text-deep">{user.email}</span>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/mail"
              className="rounded-xl bg-deep px-4 py-2.5 text-xs font-medium tracking-[0.14em] text-cream uppercase transition hover:bg-deep-hover"
            >
              Open Webmail
            </Link>
            <Link
              href="/admin"
              className="rounded-xl border border-deep/15 bg-white px-4 py-2.5 text-xs font-medium tracking-[0.14em] text-deep uppercase transition hover:border-deep"
            >
              Admin
            </Link>
          </div>
        </header>

        <MailboxManager initialDomain={domain} />
      </div>
    </main>
  );
}
