"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowRight, Search, X } from "lucide-react";
import type { SearchItem } from "@/app/api/search/route";
import { formatNaira } from "@/lib/money";

let cachedCorpus: SearchItem[] | null = null;
let corpusPromise: Promise<SearchItem[]> | null = null;

function loadSearchCorpus(): Promise<SearchItem[]> {
  if (cachedCorpus) return Promise.resolve(cachedCorpus);
  if (!corpusPromise) {
    corpusPromise = fetch("/api/search")
      .then((res) => (res.ok ? res.json() : { items: [] }))
      .then((data: { items?: SearchItem[] }) => {
        cachedCorpus = Array.isArray(data.items) ? data.items : [];
        return cachedCorpus;
      })
      .catch(() => {
        corpusPromise = null;
        return [];
      });
  }
  return corpusPromise;
}

export function SiteSearch({
  className = "",
  onNavigate,
  placeholder = "Search packs & drips…",
}: {
  className?: string;
  onNavigate?: () => void;
  placeholder?: string;
}) {
  const router = useRouter();
  const inputId = useId();
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [corpus, setCorpus] = useState<SearchItem[]>(() => cachedCorpus ?? []);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  function ensureCorpus() {
    if (corpus.length > 0) return;
    void loadSearchCorpus().then((items) => {
      if (items.length > 0) setCorpus(items);
    });
  }

  const hits = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const tokens = needle.split(/\s+/).filter(Boolean);
    return corpus
      .filter((item) => tokens.every((token) => item.keywords.includes(token)))
      .slice(0, 6);
  }, [corpus, query]);

  function submitSearch() {
    const trimmed = query.trim();
    if (!trimmed) return;
    setOpen(false);
    onNavigate?.();
    router.push(`/shop?q=${encodeURIComponent(trimmed)}`);
  }

  const showDropdown = open && query.trim().length > 0;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <label htmlFor={inputId} className="sr-only">
        Search vitamin packs and IV drips
      </label>

      <div className="group flex h-10 items-center gap-2 rounded-full border border-deep/12 bg-ivory/90 px-3.5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 focus-within:border-deep/35 focus-within:bg-white focus-within:shadow-[0_0_0_3px_rgba(11,44,33,0.06)]">
        <Search
          className="size-3.5 shrink-0 text-deep/45 transition-colors group-focus-within:text-deep"
          strokeWidth={1.75}
          aria-hidden
        />
        <input
          id={inputId}
          type="search"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          role="combobox"
          aria-expanded={showDropdown}
          aria-controls={listId}
          aria-autocomplete="list"
          className="w-full min-w-0 appearance-none bg-transparent text-[13px] text-deep placeholder:text-deep/45 outline-none [&::-webkit-search-cancel-button]:appearance-none"
          onFocus={() => {
            ensureCorpus();
            setOpen(true);
          }}
          onChange={(event) => {
            ensureCorpus();
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submitSearch();
            }
            if (event.key === "Escape") {
              setOpen(false);
              (event.target as HTMLInputElement).blur();
            }
          }}
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="grid size-5 shrink-0 place-items-center rounded-full text-deep/45 transition hover:bg-deep/8 hover:text-deep"
          >
            <X className="size-3" strokeWidth={2} />
          </button>
        ) : null}
      </div>

      {showDropdown ? (
        <div
          id={listId}
          role="listbox"
          className="animate-dropdown-in absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-deep/12 bg-ivory shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_20px_48px_-16px_rgba(8,21,15,0.2)]"
        >
          {hits.length === 0 ? (
            <p className="px-4 py-4 text-xs text-deep/60">
              No matches for &ldquo;{query.trim()}&rdquo;
            </p>
          ) : (
            <ul className="divide-y divide-deep/6 p-1.5">
              {hits.map((hit) => (
                <li key={hit.id}>
                  <Link
                    href={hit.href}
                    role="option"
                    onClick={() => {
                      setOpen(false);
                      setQuery("");
                      onNavigate?.();
                    }}
                    className="flex items-center gap-3 rounded-xl px-2.5 py-2 transition hover:bg-cream/80"
                  >
                    {hit.image ? (
                      <Image
                        src={hit.image}
                        alt=""
                        width={40}
                        height={40}
                        sizes="40px"
                        className="size-10 shrink-0 rounded-lg border border-deep/8 object-cover"
                      />
                    ) : (
                      <span className="size-10 shrink-0 rounded-lg bg-tint/60" />
                    )}
                    <div className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-deep">
                        {hit.title}
                      </span>
                      <span className="block truncate text-[11px] text-deep/55">
                        {hit.subtitle}
                      </span>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-xs font-medium tabular-nums text-deep">
                        {formatNaira(hit.price)}
                      </span>
                      <span className="block text-[9px] font-medium tracking-[0.12em] text-deep/45 uppercase">
                        {hit.type === "pack" ? "Pack" : "IV Drip"}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <button
            type="button"
            onClick={submitSearch}
            className="flex w-full items-center justify-between border-t border-deep/8 bg-cream/45 px-4 py-2.5 text-xs font-medium text-deep transition hover:bg-cream"
          >
            <span>See all matches in shop</span>
            <ArrowRight className="size-3.5" strokeWidth={1.6} aria-hidden />
          </button>
        </div>
      ) : null}
    </div>
  );
}
