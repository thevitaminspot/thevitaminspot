import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { BrandWordmark } from "@/components/brand/wordmark";
import { CookieConsentProvider } from "@/components/legal/cookie-consent";
import { Footer } from "@/components/layout/footer";
import { Header } from "@/components/layout/header";
import { PageTransition } from "@/components/layout/page-transition";
import { ScrollToTop } from "@/components/layout/scroll-to-top";
import { CartDrawerLoader } from "@/components/shop/cart-drawer-loader";
import { brand } from "@/lib/brand";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <CookieConsentProvider>
      <Suspense fallback={null}>
        <ScrollToTop />
      </Suspense>
      <Suspense
        fallback={
          <header className="site-header sticky top-0 z-40 h-[var(--site-header-height)]">
            <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-5 md:px-8">
              <Link href="/" className="flex min-w-0 flex-1 items-center gap-2.5 md:flex-none">
                <Image
                  src={brand.mark.src}
                  alt=""
                  width={44}
                  height={44}
                  sizes="44px"
                  className="size-10 shrink-0 object-contain md:size-11"
                  aria-hidden
                />
                <BrandWordmark className="min-w-0 truncate text-[1.42rem] leading-none tracking-[-0.015em] text-deep sm:text-[1.55rem] md:text-[1.7rem]" />
              </Link>
              <div className="size-10 shrink-0" aria-hidden />
            </div>
          </header>
        }
      >
        <Header />
      </Suspense>
      <Suspense fallback={<div>{children}</div>}>
        <PageTransition>{children}</PageTransition>
      </Suspense>
      <Footer />
      <CartDrawerLoader />
    </CookieConsentProvider>
  );
}
