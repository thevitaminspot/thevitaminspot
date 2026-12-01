import { SignIn } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { ClerkAuthMount } from "@/components/clerk-auth-mount";
import { siteClerkAppearance } from "@/lib/clerk-appearance";
import { hasClerk } from "@/lib/env";
import { pageAuth, pageShell, pageX, pageY } from "@/components/ui/layout-styles";

export const metadata = { title: "Sign in" };
export const instant = false;
export const prefetch = "force-disabled";

function SignInFallback() {
  return (
    <div
      className="h-80 w-full max-w-sm animate-pulse rounded-2xl border border-deep/10 bg-ivory"
      aria-hidden
    />
  );
}

function SignInPanel() {
  return (
    <ClerkAuthMount fallback={<SignInFallback />}>
      <SignIn
        routing="path"
        path="/login"
        forceRedirectUrl="/account/orders"
        fallbackRedirectUrl="/account/orders"
        appearance={siteClerkAppearance}
      />
    </ClerkAuthMount>
  );
}

export default function LoginPage() {
  if (!hasClerk()) {
    return (
      <main className={`${pageAuth} ${pageShell} text-center`}>
        <h1 className="font-display text-4xl text-deep">Sign in</h1>
        <p className="mt-4 leading-relaxed text-deep/70">
          Add <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> and <code>CLERK_SECRET_KEY</code> to
          open accounts. You can still shop and book as a guest.
        </p>
      </main>
    );
  }

  return (
    <main className={`grid min-h-[70vh] place-items-center ${pageX} ${pageY}`}>
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <h1 className="font-display text-3xl text-deep md:text-4xl">Welcome back</h1>
          <p className="mx-auto mt-2 max-w-sm text-xs leading-relaxed text-deep/65">
            Sign in to see your orders and drip bookings.
          </p>
        </div>

        <div className="flex justify-center">
          <Suspense fallback={<SignInFallback />}>
            <SignInPanel />
          </Suspense>
        </div>

        <div className="rounded-2xl border border-deep/10 bg-ivory p-4 text-center text-xs text-deep/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="font-medium text-deep">Shopping or booking as a guest?</p>
          <p className="mt-1 text-deep/60">
            You don&apos;t need an account to buy a pack or book a drip.
          </p>
          <div className="mt-3 flex items-center justify-center gap-4 font-medium">
            <Link href="/shop" className="text-deep underline hover:text-sage">
              See the packs
            </Link>
            <span className="text-deep/30">·</span>
            <Link href="/infusions" className="text-deep underline hover:text-sage">
              Book a drip
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
