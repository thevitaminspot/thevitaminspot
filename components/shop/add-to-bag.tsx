"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import type { CatalogProduct } from "@/lib/catalog";
import { formatNaira } from "@/lib/money";
import { useCartStore } from "@/stores/cart-store";

export function AddToBag({ product }: { product: CatalogProduct }) {
  const add = useCartStore((state) => state.add);
  const openCart = useCartStore((state) => state.open);
  const inBagQty = useCartStore(
    (state) => state.items.find((line) => line.productId === product.id)?.quantity ?? 0,
  );
  const [quantity, setQuantity] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const isOutOfStock = product.stock < 1;
  const maxQty = Math.max(1, Math.min(product.stock, 20));

  function handleAdd() {
    if (isOutOfStock) return;
    add(
      {
        productId: product.id,
        slug: product.slug,
        name: product.name,
        price: product.price,
        image: product.images[0]?.url ?? "",
      },
      quantity,
    );
    setJustAdded(true);
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setJustAdded(false), 1600);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        {!isOutOfStock ? (
          <div
            className="inline-flex h-12 shrink-0 items-center justify-between rounded-full border border-deep/15 bg-white px-1.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:w-32"
            aria-label="Quantity"
          >
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              aria-label="Decrease quantity"
              className="grid size-9 place-items-center rounded-full text-deep/75 transition hover:bg-cream hover:text-deep active:scale-90 disabled:opacity-35"
            >
              <Minus className="size-3.5" strokeWidth={2} />
            </button>
            <span className="min-w-7 text-center text-sm font-medium tabular-nums text-deep">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              disabled={quantity >= maxQty}
              aria-label="Increase quantity"
              className="grid size-9 place-items-center rounded-full text-deep/75 transition hover:bg-cream hover:text-deep active:scale-90 disabled:opacity-35"
            >
              <Plus className="size-3.5" strokeWidth={2} />
            </button>
          </div>
        ) : null}

        <button
          type="button"
          disabled={isOutOfStock}
          onClick={handleAdd}
          className={`group inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-full border px-6 py-3 text-[11px] font-medium tracking-[0.16em] uppercase transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:translate-y-0 active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep disabled:pointer-events-none ${
            isOutOfStock
              ? "border-deep/10 bg-deep/6 text-deep/45"
              : justAdded
                ? "border-sage bg-sage text-deep shadow-[0_10px_24px_-10px_rgba(139,165,117,0.55)]"
                : "border-deep bg-deep text-cream shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_24px_-10px_rgba(11,44,33,0.45)] hover:-translate-y-[0.5px] hover:bg-deep-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_14px_28px_-10px_rgba(11,44,33,0.48)]"
          }`}
        >
          {justAdded ? (
            <>
              <Check className="size-4" strokeWidth={2} aria-hidden />
              <span>Added to bag</span>
            </>
          ) : isOutOfStock ? (
            <span>Sold out</span>
          ) : (
            <>
              <ShoppingBag className="size-4" strokeWidth={1.65} aria-hidden />
              <span>Add to bag</span>
              <span className="opacity-45" aria-hidden>
                ·
              </span>
              <span className="tabular-nums">{formatNaira(product.price * quantity)}</span>
            </>
          )}
        </button>
      </div>

      {inBagQty > 0 ? (
        <div className="flex items-center justify-between rounded-full border border-deep/10 bg-white/75 px-4 py-2 text-xs text-deep/75">
          <span>
            <strong className="font-medium text-deep">{inBagQty}</strong> already in your bag
          </span>
          <button
            type="button"
            onClick={openCart}
            className="font-medium text-deep underline decoration-deep/30 underline-offset-4 transition hover:decoration-deep"
          >
            View bag →
          </button>
        </div>
      ) : null}
    </div>
  );
}
