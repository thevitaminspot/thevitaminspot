import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, LayoutDashboard, Mail } from "lucide-react";
import { BrandWordmark } from "@/components/brand/wordmark";
import { MailboxManager } from "@/components/mail/mailbox-manager";
import { DynamicMarker } from "@/components/ui/dynamic-marker";
import { brand } from "@/lib/brand";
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
          <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] text-deep">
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
              Loading Mailboxes…
            </p>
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
    <div className="min-h-[100dvh] bg-[linear-gradient(180deg,#f8f5ef_0%,#f4efe4_100%)] text-deep">
      {/* Cohesive top chrome bar matching AdminShell */}
      <header className="sticky top-0 z-20 border-b border-deep/8 bg-ivory/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-3.5 md:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/mail" className="flex items-center gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-deep text-cream ring-1 ring-deep/10">
                <Image
                  src={brand.mark.src}
                  alt=""
                  width={24}
                  height={24}
                  className="size-6 object-contain"
                />
              </span>
              <span className="hidden sm:block">
                <BrandWordmark className="block text-lg leading-tight text-deep" />
              </span>
            </Link>
            <span className="hidden text-deep/25 sm:inline">/</span>
            <p className="truncate text-[10px] tracking-[0.18em] text-deep/65 uppercase">
              Webmail <span className="mx-1.5 text-deep/35">/</span>
              <span className="font-medium text-deep">Mailboxes</span>
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/mail"
              className="inline-flex items-center gap-1.5 rounded-full border border-deep bg-deep px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_6px_16px_-10px_rgba(11,44,33,0.4)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97]"
            >
              <Mail className="size-3.5" aria-hidden />
              Webmail
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-full border border-deep/15 bg-ivory px-4 py-2 text-[11px] font-medium tracking-[0.14em] text-deep uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/35 hover:bg-white active:scale-[0.97]"
            >
              <LayoutDashboard className="size-3.5" aria-hidden />
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-8 md:px-8 md:py-10">
        <Link
          href="/mail"
          className="mb-6 inline-flex items-center gap-2 text-[11px] tracking-[0.12em] text-deep/50 uppercase transition hover:text-deep"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          Back to Webmail
        </Link>

        <header className="mb-8 border-b border-deep/8 pb-7">
          <p className="text-[11px] font-medium tracking-[0.22em] text-deep/65 uppercase">
            Webmail · Administration
          </p>
          <h1 className="font-display mt-1 text-4xl text-deep sm:text-[2.75rem]">Mailboxes</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-deep/70">
            Create custom addresses on <strong className="font-medium text-deep">@{domain}</strong>{" "}
            and grant team members scoped inbox access. Signed in as{" "}
            <span className="font-medium text-deep">{user.email}</span>.
          </p>
        </header>

        <MailboxManager initialDomain={domain} />
      </main>
    </div>
  );
}
