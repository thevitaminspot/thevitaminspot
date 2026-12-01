"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { formatNaira } from "@/lib/money";
import { formSubmitInline } from "@/components/ui/form-styles";
import { useCartStore } from "@/stores/cart-store";

export function CartDrawer() {
  const router = useRouter();
  const items = useCartStore((state) => state.items);
  const isOpen = useCartStore((state) => state.isOpen);
  const close = useCartStore((state) => state.close);
  const setQuantity = useCartStore((state) => state.setQuantity);
  const remove = useCartStore((state) => state.remove);
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, close]);

  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end transition-visibility duration-300 ${
        isOpen ? "pointer-events-auto visible" : "pointer-events-none invisible"
      }`}
      role="dialog"
      aria-modal={isOpen ? "true" : undefined}
      aria-hidden={!isOpen}
      aria-label="Your bag"
    >
      {/* Dimmed backdrop with smooth fade in & out */}
      <button
        type="button"
        tabIndex={isOpen ? 0 : -1}
        className={`absolute inset-0 bg-ink/45 backdrop-blur-[3px] transition-opacity duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? "opacity-100" : "opacity-0"
        }`}
        aria-label="Close bag"
        onClick={close}
      />

      {/* Silky slide-in / slide-out sheet */}
      <aside
        className={`relative z-10 flex h-full w-full max-w-md flex-col border-l border-deep/10 bg-gradient-to-b from-white via-[color-mix(in_srgb,var(--color-cream)_45%,white)] to-cream shadow-[-18px_0_48px_rgba(8,21,15,0.16)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-deep/8 bg-white/80 px-5 py-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-[1.65rem] leading-none text-deep">Your bag</h2>
            <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-deep px-2 text-[11px] font-medium tabular-nums text-cream">
              {itemCount}
            </span>
          </div>
          <button
            type="button"
            tabIndex={isOpen ? 0 : -1}
            onClick={close}
            aria-label="Close bag"
            className="nav-icon grid size-10 place-items-center rounded-full text-deep/70 hover:text-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-deep"
          >
            <X className="size-5" strokeWidth={1.6} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="grid size-14 place-items-center rounded-full bg-deep/[0.06] text-deep/60">
                <ShoppingBag className="size-6" strokeWidth={1.45} aria-hidden />
              </div>
              <p className="font-display mt-5 text-2xl text-deep">Your bag is empty</p>
              <p className="mt-2 max-w-xs text-xs leading-relaxed text-deep/60">
                Explore daily vitamin packs curated for energy, glow, and immunity.
              </p>
              <Link
                href="/shop"
                onClick={close}
                tabIndex={isOpen ? 0 : -1}
                className={`mt-6 ${formSubmitInline}`}
              >
                Explore packs
              </Link>
            </div>
          ) : (
            <ul className="space-y-3.5">
              {items.map((item) => (
                <li
                  key={item.productId}
                  className="flex gap-3.5 rounded-2xl border border-deep/8 bg-white/90 p-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition hover:border-deep/15"
                >
                  <Link
                    href={`/shop/${item.slug}`}
                    onClick={close}
                    tabIndex={isOpen ? 0 : -1}
                    className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-deep/8 bg-cream"
                  >
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="80px"
                        className="object-cover"
                      />
                    ) : (
                      <div className="size-full bg-tint/60" />
                    )}
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/shop/${item.slug}`}
                          onClick={close}
                          tabIndex={isOpen ? 0 : -1}
                          className="block truncate text-sm font-medium text-deep transition hover:text-deep-hover"
                        >
                          {item.name}
                        </Link>
                        <p className="mt-0.5 text-xs tabular-nums text-deep/60">
                          {formatNaira(item.price)} each
                        </p>
                      </div>
                      <button
                        type="button"
                        tabIndex={isOpen ? 0 : -1}
                        onClick={() => remove(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="grid size-8 shrink-0 place-items-center rounded-full text-deep/45 transition hover:bg-red-50 hover:text-red-700 active:scale-90"
                      >
                        <Trash2 className="size-3.5" strokeWidth={1.65} />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex h-9 items-center rounded-full border border-deep/12 bg-cream/55 px-1">
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => setQuantity(item.productId, item.quantity - 1)}
                          className="grid size-7 place-items-center rounded-full text-deep/75 transition hover:bg-white hover:text-deep active:scale-90"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="size-3" strokeWidth={2} />
                        </button>
                        <span className="min-w-7 text-center text-xs font-semibold tabular-nums text-deep">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          tabIndex={isOpen ? 0 : -1}
                          onClick={() => setQuantity(item.productId, item.quantity + 1)}
                          className="grid size-7 place-items-center rounded-full text-deep/75 transition hover:bg-white hover:text-deep active:scale-90"
                          aria-label="Increase quantity"
                        >
                          <Plus className="size-3" strokeWidth={2} />
                        </button>
                      </div>

                      <span className="font-display text-base tabular-nums text-deep">
                        {formatNaira(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-deep/10 bg-white/85 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] backdrop-blur-md">
          {items.length > 0 ? (
            <>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-deep/65">
                  <span>
                    Subtotal ({itemCount} {itemCount === 1 ? "item" : "items"})
                  </span>
                  <span className="font-medium tabular-nums text-deep">{formatNaira(total)}</span>
                </div>
                <div className="flex justify-between text-deep/65">
                  <span>Delivery</span>
                  <span>Calculated at checkout</span>
                </div>
              </div>

              <div className="mt-3.5 flex items-baseline justify-between border-t border-deep/10 pt-3">
                <span className="text-sm font-medium text-deep">Estimated subtotal</span>
                <span className="font-display text-2xl tabular-nums text-deep">
                  {formatNaira(total)}
                </span>
              </div>

              <button
                type="button"
                tabIndex={isOpen ? 0 : -1}
                onClick={() => {
                  close();
                  router.push("/checkout");
                }}
                className="group mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-full border border-deep bg-deep px-6 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_24px_-10px_rgba(11,44,33,0.45)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.98]"
              >
                <span>Proceed to checkout</span>
                <span
                  className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-cream/15 text-xs transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden
                >
                  →
                </span>
              </button>

              <p className="mt-3 text-center text-[11px] text-deep/55">
                Same-day Abuja delivery before 3pm · Nationwide &amp; international shipping
              </p>
            </>
          ) : (
            <button
              type="button"
              disabled
              className="flex min-h-12 w-full cursor-not-allowed items-center justify-center rounded-full border border-deep/10 bg-deep/5 text-[11px] font-medium tracking-[0.16em] text-deep/45 uppercase"
            >
              Add a pack to checkout
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}
