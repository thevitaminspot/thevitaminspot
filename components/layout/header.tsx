"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { ArrowRight, Menu, Search, ShoppingBag, X } from "lucide-react";
import { AccountButton } from "@/components/layout/account-button";
import { SiteSearch } from "@/components/layout/site-search";
import { BrandWordmark } from "@/components/brand/wordmark";
import { brand } from "@/lib/brand";
import { site, whatsappHref } from "@/lib/site";
import { useCartStore } from "@/stores/cart-store";
import { useUiStore } from "@/stores/ui-store";

const links = [
  { href: "/shop", label: "Shop", description: "Daily vitamin packs & supplements" },
  { href: "/infusions", label: "Infusions", description: "Nurse-led IV drips in Abuja" },
  { href: "/contact", label: "Contact", description: "Theodak Plaza, CBD · WhatsApp" },
];

function isCurrent(href: string, pathname: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function MobileDropdown({
  open,
  menuId,
  pathname,
  onClose,
}: {
  open: boolean;
  menuId: string;
  pathname: string;
  onClose: () => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.focus({ preventScroll: true });

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const onInfusionsPage = isCurrent("/infusions", pathname);

  return (
    <div
      className="fixed inset-x-0 top-[var(--site-header-height)] bottom-0 z-50 md:hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
    >
      {/* Dimmed backdrop — tap outside to dismiss */}
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="animate-backdrop-in absolute inset-0 bg-ink/35 backdrop-blur-[3px]"
      />

      {/* Crisp botanical dropdown sheet anchored seamlessly beneath header */}
      <div
        id={menuId}
        ref={sheetRef}
        tabIndex={-1}
        className="animate-nav-sheet relative max-h-full overflow-y-auto overscroll-contain rounded-b-3xl border-b border-deep/12 bg-[color-mix(in_srgb,var(--color-cream)_42%,white)] shadow-[0_24px_60px_-16px_rgba(8,21,15,0.25)] outline-none"
      >
        <div className="px-5 pt-4 pb-6 sm:px-6">
          <SiteSearch onNavigate={onClose} />

          <nav className="mt-4" aria-label="Mobile">
            <ul className="divide-y divide-deep/10">
              {links.map((link, index) => {
                const current = isCurrent(link.href, pathname);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      onClick={onClose}
                      aria-current={current ? "page" : undefined}
                      className="group flex items-center justify-between gap-4 py-3.5 transition"
                    >
                      <div className="flex min-w-0 items-baseline gap-3">
                        <span
                          className={`text-[11px] tabular-nums ${
                            current ? "font-semibold text-deep" : "text-deep/40"
                          }`}
                        >
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div className="min-w-0">
                          <span className="flex items-center gap-2">
                            <span
                              className={`font-display text-[1.45rem] leading-none tracking-[-0.015em] ${
                                current ? "text-deep" : "text-deep/85 group-hover:text-deep"
                              }`}
                            >
                              {link.label}
                            </span>
                            {current ? (
                              <span className="size-1.5 rounded-full bg-sage" aria-hidden />
                            ) : null}
                          </span>
                          <span className="mt-1 block text-xs text-deep/60">
                            {link.description}
                          </span>
                        </div>
                      </div>
                      <ArrowRight
                        className="size-4 shrink-0 text-deep/35 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-deep"
                        strokeWidth={1.6}
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Account & quick shortcuts */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-deep/10 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/account/orders"
                onClick={onClose}
                className="inline-flex h-10 items-center rounded-full border border-deep/12 bg-ivory px-4 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition hover:border-deep/35 hover:bg-white active:scale-[0.97]"
              >
                My orders
              </Link>
              <Link
                href="/account/bookings"
                onClick={onClose}
                className="inline-flex h-10 items-center rounded-full border border-deep/12 bg-ivory px-4 text-xs font-medium text-deep shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition hover:border-deep/35 hover:bg-white active:scale-[0.97]"
              >
                My bookings
              </Link>
            </div>
            <AccountButton onNavigate={onClose} />
          </div>

          {/* Primary full-pill CTA */}
          <div className="mt-5">
            <Link
              href={onInfusionsPage ? "/shop" : "/infusions"}
              onClick={onClose}
              className="group inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-deep bg-deep px-6 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_24px_-10px_rgba(11,44,33,0.45)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-deep-hover active:scale-[0.98]"
            >
              <span>{onInfusionsPage ? "Shop vitamin packs" : "Book an IV drip"}</span>
              <span
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-cream/15 text-xs transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden
              >
                →
              </span>
            </Link>
          </div>

          {/* Quiet Abuja lounge strip */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 pb-[env(safe-area-inset-bottom)] text-xs text-deep/60">
            <a
              href={site.address.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-deep"
            >
              Theodak Plaza, CBD, Abuja ↗
            </a>
            <div className="flex items-center gap-3">
              <a
                href={`tel:${site.phoneHref}`}
                className="transition hover:text-deep"
              >
                Call
              </a>
              <a
                href={whatsappHref("Hi The Vitamin Spot, I'd like to ask about your packs or IV drips.")}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-deep transition hover:opacity-75"
              >
                WhatsApp ↗
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function Header() {
  const pathname = usePathname();
  const menuId = useId();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const count = useCartStore((state) =>
    state.items.reduce((sum, item) => sum + item.quantity, 0),
  );
  const openCart = useCartStore((state) => state.open);
  const isNavOpen = useUiStore((state) => state.isNavOpen);
  const openNav = useUiStore((state) => state.openNav);
  const closeNav = useUiStore((state) => state.closeNav);

  useEffect(() => {
    closeNav();
  }, [pathname, closeNav]);

  return (
    <>
      <header
        className={`sticky top-0 h-[var(--site-header-height)] ${
          isNavOpen ? "site-header-solid z-[60]" : "site-header z-40"
        }`}
      >
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-5 md:px-8">
          <Link
            href="/"
            className="flex min-w-0 flex-1 items-center gap-2.5 transition active:scale-[0.985] md:flex-none"
            onClick={closeNav}
          >
            <Image
              src={brand.mark.src}
              alt=""
              width={44}
              height={44}
              sizes="44px"
              className="size-9 shrink-0 object-contain sm:size-10 md:size-11"
              aria-hidden
            />
            <BrandWordmark className="min-w-0 truncate text-[1.38rem] leading-none tracking-[-0.015em] text-deep sm:text-[1.52rem] md:text-[1.68rem]" />
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {links.map((link) => {
              const current = isCurrent(link.href, pathname);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  className={`group relative px-3.5 py-2 text-[11px] tracking-[0.16em] uppercase transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep ${
                    current ? "font-medium text-deep" : "text-deep/65 hover:text-deep"
                  }`}
                >
                  {link.label}
                  <span
                    className={`absolute inset-x-3.5 -bottom-0.5 h-px origin-left bg-deep/75 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      current ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100"
                    }`}
                    aria-hidden
                  />
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <SiteSearch className="mr-1 hidden w-48 lg:block xl:w-56" />

            <Link
              href="/shop#shop-search"
              onClick={closeNav}
              className="nav-icon grid size-10 place-items-center rounded-full text-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep lg:hidden"
              aria-label="Search packs"
            >
              <Search className="size-[1.1rem]" strokeWidth={1.55} />
            </Link>

            <button
              type="button"
              onClick={() => {
                closeNav();
                openCart();
              }}
              className="nav-icon relative grid size-10 place-items-center rounded-full text-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep"
              aria-label={mounted && count > 0 ? `Open bag, ${count} items` : "Open bag"}
            >
              <ShoppingBag className="size-[1.12rem]" strokeWidth={1.55} />
              {mounted && count > 0 ? (
                <span
                  key={count}
                  className="animate-badge-pop absolute top-0.5 right-0.5 flex h-[1.05rem] min-w-[1.05rem] items-center justify-center rounded-full bg-deep px-1 text-[9px] font-semibold leading-none text-cream ring-2 ring-cream"
                >
                  {count > 99 ? "99+" : count}
                </span>
              ) : null}
            </button>

            <span className="mx-1 hidden h-5 w-px bg-deep/12 md:inline-block" aria-hidden />

            <div className="hidden md:block">
              <AccountButton />
            </div>

            <button
              type="button"
              className={`nav-icon grid size-10 place-items-center rounded-full text-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep md:hidden ${
                isNavOpen ? "bg-deep/8" : ""
              }`}
              onClick={isNavOpen ? closeNav : openNav}
              aria-label={isNavOpen ? "Close menu" : "Open menu"}
              aria-expanded={isNavOpen}
              aria-controls={menuId}
            >
              {isNavOpen ? (
                <X className="size-5" strokeWidth={1.65} />
              ) : (
                <Menu className="size-5" strokeWidth={1.65} />
              )}
            </button>
          </div>
        </div>
      </header>

      <MobileDropdown
        open={isNavOpen}
        menuId={menuId}
        pathname={pathname}
        onClose={closeNav}
      />
    </>
  );
}
