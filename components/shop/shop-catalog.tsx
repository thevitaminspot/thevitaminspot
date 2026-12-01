"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { ProductCard } from "@/components/shop/product-card";
import { Reveal } from "@/components/ui/reveal";
import type { CatalogProduct } from "@/lib/catalog";
import { interactiveControl } from "@/components/ui/form-styles";

const sorts = [
  { id: "featured", label: "Featured" },
  { id: "price-asc", label: "Price: Low to High" },
  { id: "price-desc", label: "Price: High to Low" },
] as const;

export function ShopCatalog({ products }: { products: CatalogProduct[] }) {
  const [query, setQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("q") ?? "";
  });
  const [sort, setSort] = useState<(typeof sorts)[number]["id"]>("featured");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.hash !== "#shop-search") return;
    const input = document.getElementById("shop-search");
    if (input instanceof HTMLInputElement) {
      window.requestAnimationFrame(() => input.focus());
    }
  }, []);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products
      .filter((product) => {
        if (!needle) return true;
        return `${product.name} ${product.tagline} ${product.description} ${product.ingredients.join(" ")} ${product.benefits.join(" ")}`
          .toLowerCase()
          .includes(needle);
      })
      .sort((left, right) => {
        if (sort === "price-asc") return left.price - right.price;
        if (sort === "price-desc") return right.price - left.price;
        return (
          Number(right.featured) - Number(left.featured) ||
          left.name.localeCompare(right.name)
        );
      });
  }, [products, query, sort]);

  return (
    <div className="mt-10">
      <div className="rounded-3xl border border-deep/10 bg-ivory/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_12px_30px_-24px_rgba(11,44,33,0.16)] backdrop-blur-sm sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
          {/* Silky full-pill search bar */}
          <div className="min-w-0 flex-1 lg:max-w-md">
            <label htmlFor="shop-search" className="sr-only">
              Find a pack
            </label>
            <div className="group flex h-12 items-center gap-3 rounded-full border border-deep/12 bg-cream/45 px-4 transition-all duration-200 focus-within:border-deep/35 focus-within:bg-white focus-within:shadow-[0_0_0_4px_rgba(11,44,33,0.06)]">
              <Search
                className="size-4 shrink-0 text-deep/45 transition-colors group-focus-within:text-deep"
                strokeWidth={1.65}
                aria-hidden
              />
              <input
                id="shop-search"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search packs, ingredients, or benefits…"
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
                className="w-full min-w-0 appearance-none bg-transparent text-sm text-deep placeholder:text-deep/45 outline-none scroll-mt-28 [&::-webkit-search-cancel-button]:appearance-none"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className={`grid size-7 shrink-0 place-items-center rounded-full bg-deep/6 text-deep/65 transition hover:bg-deep/12 hover:text-deep active:scale-95 ${interactiveControl}`}
                >
                  <X className="size-3.5" strokeWidth={2} aria-hidden />
                </button>
              ) : null}
            </div>
          </div>

          {/* Tactile pill sort chips */}
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Sort packs"
          >
            {sorts.map((option) => {
              const active = sort === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSort(option.id)}
                  aria-pressed={active}
                  className={`inline-flex min-h-10 items-center rounded-full px-4 py-2 text-xs font-medium tracking-[-0.005em] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] ${interactiveControl} ${
                    active
                      ? "bg-deep text-cream shadow-[0_6px_16px_-8px_rgba(11,44,33,0.5)]"
                      : "border border-deep/12 bg-ivory text-deep/70 hover:border-deep/35 hover:bg-white hover:text-deep"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-t border-deep/8 pt-3 text-xs text-deep/60">
          <span>
            {filtered.length === products.length
              ? `Showing all ${products.length} ${products.length === 1 ? "pack" : "packs"}`
              : `${filtered.length} of ${products.length} packs matched`}
          </span>
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="font-medium text-deep underline decoration-deep/30 underline-offset-4 transition hover:decoration-deep"
            >
              Reset filter
            </button>
          ) : null}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-12 rounded-3xl border border-deep/10 bg-ivory p-10 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="font-display text-3xl text-deep">Nothing matched.</p>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-deep/65">
            Try another ingredient or benefit, or clear search to browse every pack.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className={`mt-6 inline-flex min-h-11 items-center justify-center rounded-full border border-deep bg-deep px-6 py-2.5 text-[11px] font-medium tracking-[0.16em] text-cream uppercase transition hover:bg-deep-hover active:scale-[0.97] ${interactiveControl}`}
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:gap-8">
          {filtered.map((product, index) => (
            <Reveal key={product.id} delay={(index % 6) * 55}>
              <ProductCard product={product} />
            </Reveal>
          ))}
        </div>
      )}
    </div>
  );
}
