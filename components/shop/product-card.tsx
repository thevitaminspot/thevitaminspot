"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check, Plus } from "lucide-react";
import { formatNaira } from "@/lib/money";
import type { CatalogProduct } from "@/lib/catalog";
import { useCartStore } from "@/stores/cart-store";
import { surface } from "@/components/ui/layout-styles";

export function ProductCard({ product }: { product: CatalogProduct }) {
  const add = useCartStore((state) => state.add);
  const [justAdded, setJustAdded] = useState(false);
  const [loadHover, setLoadHover] = useState(false);
  const addedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current);
    };
  }, []);

  const photo = product.images[0];
  const hover = product.images[1];
  const isOutOfStock = product.stock <= 0;
  const isLowStock = product.stock > 0 && product.stock <= 5;
  const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;

  function handleAdd() {
    if (isOutOfStock) return;
    add({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      price: product.price,
      image: photo?.url || "",
    });
    setJustAdded(true);
    if (addedTimerRef.current) window.clearTimeout(addedTimerRef.current);
    addedTimerRef.current = window.setTimeout(() => setJustAdded(false), 1500);
  }

  return (
    <article
      onPointerEnter={(event) => {
        if (hover && event.pointerType === "mouse") setLoadHover(true);
      }}
      className={`group ${surface} flex h-full flex-col overflow-hidden rounded-3xl shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-1 hover:border-deep/18 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.9),0_20px_40px_-16px_rgba(11,44,33,0.14)]`}
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-tint/25">
        <Link href={`/shop/${product.slug}`} className="block size-full">
          {photo ? (
            <Image
              src={photo.url}
              alt={photo.alt || product.name}
              width={800}
              height={1000}
              sizes="(min-width: 1280px) 360px, (min-width: 1024px) 31vw, (min-width: 640px) 48vw, 96vw"
              className="size-full object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.045]"
            />
          ) : (
            <div className="size-full bg-tint/60" />
          )}

          {hover && loadHover ? (
            <Image
              src={hover.url}
              alt=""
              width={800}
              height={1000}
              sizes="(min-width: 1280px) 360px, (min-width: 1024px) 31vw, (min-width: 640px) 48vw, 96vw"
              loading="lazy"
              className="absolute inset-0 size-full object-cover opacity-0 transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:opacity-100"
            />
          ) : null}
        </Link>

        {/* Frosted luxury badges */}
        <div className="pointer-events-none absolute top-3.5 left-3.5 flex flex-col gap-1.5">
          {isOutOfStock ? (
            <span className="rounded-full bg-deep/90 px-3 py-1 text-[10px] font-medium tracking-[0.14em] text-cream uppercase backdrop-blur-md">
              Sold out
            </span>
          ) : isLowStock ? (
            <span className="rounded-full bg-amber-900/90 px-3 py-1 text-[10px] font-medium tracking-[0.14em] text-white uppercase backdrop-blur-md">
              {`Only ${product.stock} Left`}
            </span>
          ) : null}

          {hasDiscount && !isOutOfStock ? (
            <span className="rounded-full bg-cream/90 px-3 py-1 text-[10px] font-medium tracking-[0.14em] text-deep uppercase shadow-xs backdrop-blur-md">
              Special Offer
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <Link
            href={`/shop/${product.slug}`}
            className="font-display block text-[1.4rem] leading-snug text-deep transition-colors hover:text-deep-hover md:text-[1.55rem]"
          >
            {product.name}
          </Link>
          <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-deep/65">
            {product.tagline}
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-deep/8 pt-4">
          <div className="flex items-baseline gap-2">
            <p className="font-display text-xl tabular-nums text-deep md:text-[1.35rem]">
              {formatNaira(product.price)}
            </p>
            {hasDiscount ? (
              <p className="text-xs tabular-nums text-deep/45 line-through">
                {formatNaira(product.compareAtPrice!)}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            disabled={isOutOfStock}
            onClick={handleAdd}
            className={`inline-flex min-h-10 items-center gap-1.5 rounded-full px-4 py-2 text-[11px] font-medium tracking-[0.14em] uppercase transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.95] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep ${
              isOutOfStock
                ? "cursor-not-allowed border border-deep/10 bg-deep/5 text-deep/40"
                : justAdded
                  ? "border border-sage bg-sage text-deep shadow-[0_6px_16px_-6px_rgba(139,165,117,0.65)]"
                  : "border border-deep/18 bg-cream/60 text-deep hover:border-deep hover:bg-deep hover:text-cream"
            }`}
          >
            {justAdded ? (
              <>
                <Check className="size-3.5" strokeWidth={2.2} aria-hidden />
                <span>Added</span>
              </>
            ) : isOutOfStock ? (
              <span>Sold out</span>
            ) : (
              <>
                <Plus className="size-3.5" strokeWidth={2} aria-hidden />
                <span>Add</span>
              </>
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
