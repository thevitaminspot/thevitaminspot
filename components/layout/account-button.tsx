"use client";

import { Show, UserButton } from "@clerk/nextjs";
import { Calendar, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { siteClerkAppearance } from "@/lib/clerk-appearance";
import { useClientMounted } from "@/lib/hooks/use-client-mounted";

export function AccountButton({
  className = "",
  onNavigate,
  userButtonAppearance,
}: {
  className?: string;
  onNavigate?: () => void;
  userButtonAppearance?: {
    elements?: {
      userButtonAvatarBox?: string;
    };
  };
}) {
  const mounted = useClientMounted();
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);

  const pillClass = `inline-flex h-10 items-center justify-center rounded-full border border-deep/18 bg-white/80 px-4 text-xs font-medium tracking-[0.02em] text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep hover:bg-deep hover:text-cream active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep ${className}`;

  if (!clerkEnabled || !mounted) {
    return (
      <Link href="/login" className={pillClass} onClick={onNavigate} aria-label="Sign in">
        Sign in
      </Link>
    );
  }

  return (
    <>
      <Show when="signed-out">
        <Link href="/login" className={pillClass} onClick={onNavigate} aria-label="Sign in">
          Sign in
        </Link>
      </Show>
      <Show when="signed-in">
        <div className="inline-flex h-10 items-center justify-center px-1">
          <UserButton
            appearance={{
              ...siteClerkAppearance,
              elements: {
                ...siteClerkAppearance.elements,
                ...userButtonAppearance?.elements,
                userButtonAvatarBox:
                  userButtonAppearance?.elements?.userButtonAvatarBox ??
                  "size-8 rounded-full ring-1 ring-deep/20",
              },
            }}
          >
            <UserButton.MenuItems>
              <UserButton.Action label="manageAccount" />
              <UserButton.Link
                label="My orders"
                labelIcon={<ShoppingBag className="size-4" />}
                href="/account/orders"
              />
              <UserButton.Link
                label="My bookings"
                labelIcon={<Calendar className="size-4" />}
                href="/account/bookings"
              />
              <UserButton.Action label="signOut" />
            </UserButton.MenuItems>
          </UserButton>
        </div>
      </Show>
    </>
  );
}
