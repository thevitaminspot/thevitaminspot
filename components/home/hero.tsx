import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { site } from "@/lib/site";

export function Hero({
  packs,
}: {
  packs: { href: string; name: string; price: string; image: string }[];
}) {
  const lead = packs[0];

  return (
    <section className="hero-stage hero-viewport flex flex-col overflow-hidden text-cream 2xl:overflow-visible">
      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-rows-[auto_minmax(0,1fr)] items-center gap-x-10 gap-y-[clamp(0.75rem,2vh,1.5rem)] px-5 py-[clamp(1rem,2.4vh,2rem)] md:px-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-1 lg:items-stretch">
        <div className="min-w-0 max-w-xl self-center">
          <p className="animate-hero-in text-[11px] font-medium tracking-[0.26em] text-champagne uppercase">
            {site.name} · {site.address.city}
          </p>
          <h1 className="animate-hero-in hero-delay-1 font-display mt-3 text-[clamp(2.85rem,6vw,5.25rem)] font-light leading-[0.96] tracking-[-0.015em] text-balance">
            Daily vitamins <span className="italic text-champagne">&amp;</span> IV drips.
          </h1>
          <p className="animate-hero-in hero-delay-2 mt-3.5 max-w-md text-sm leading-relaxed text-cream/80 text-pretty sm:mt-4 sm:text-base sm:leading-7">
            Take-home packs delivered across Abuja — or visit our CBD lounge for a one-hour drip.
          </p>
          <div className="animate-hero-in hero-delay-3 mt-6 flex flex-wrap gap-2.5 sm:mt-7 sm:gap-3">
            <Button href="/shop" variant="cream" className="min-h-11 px-5 sm:min-h-12 sm:px-6">
              Shop Packs
            </Button>
            <Link
              href="/infusions"
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-cream/35 bg-white/[0.04] px-5 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase backdrop-blur-xs transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:border-cream hover:bg-cream hover:text-deep active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream sm:min-h-12 sm:px-6 sm:py-3.5"
            >
              Book a Drip
            </Link>
          </div>
        </div>

        <div className="relative flex min-h-0 w-full items-center justify-center self-stretch lg:justify-end">
          {/* Height-first: arch never exceeds the media slot, so the strip cannot clip it. */}
          <div className="relative mx-auto aspect-[3/4] h-full max-h-full w-auto max-w-full lg:mx-0 lg:max-h-[min(100%,28rem)] xl:max-h-[min(100%,30rem)] 2xl:h-[28rem] 2xl:max-h-[28rem]">
            <div className="hero-arch absolute inset-0 overflow-hidden border border-cream/15 shadow-[0_18px_40px_rgba(0,0,0,0.22)]">
              <Image
                src="/images/lifestyle/hero-softgels.jpg"
                alt="Golden vitamin softgel capsules in a clear jar"
                fill
                preload
                className="object-cover object-center"
                sizes="(min-width: 1024px) 420px, 85vw"
              />
              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-deep/65 to-transparent sm:h-24" />
            </div>
            {lead?.image ? (
              <Link
                href={lead.href}
                className="animate-hero-in hero-delay-4 absolute bottom-0 left-0 z-10 flex w-[min(100%,13rem)] items-center gap-2 rounded-2xl border border-cream/20 bg-cream p-1.5 text-deep shadow-[0_10px_24px_rgba(0,0,0,0.18)] focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-cream sm:-left-4 sm:w-[14rem] sm:gap-2.5 sm:p-2"
              >
                <Image
                  src={lead.image}
                  alt={lead.name}
                  width={72}
                  height={72}
                  sizes="48px"
                  className="size-11 shrink-0 rounded-xl object-cover sm:size-14"
                />
                <span className="min-w-0 pr-1">
                  <span className="block truncate text-xs leading-4 sm:text-sm sm:leading-5">
                    {lead.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-deep/55 sm:text-sm">
                    {lead.price}
                  </span>
                </span>
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      {packs.length > 0 ? (
        <div className="animate-hero-in hero-delay-5 shrink-0 border-t border-cream/10">
          <ul className="scrollbar-none mx-auto flex max-w-6xl snap-x snap-mandatory gap-0 overflow-x-auto sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-3">
            {packs.slice(0, 3).map((pack) => (
              <li
                key={pack.href}
                className="min-w-[78%] snap-start border-cream/10 sm:min-w-0 sm:border-l first:sm:border-l-0"
              >
                <Link
                  href={pack.href}
                  className="flex min-h-11 items-center gap-3 px-5 py-[clamp(0.55rem,1.2vh,0.9rem)] transition hover:bg-white/5 focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-cream sm:gap-4 md:px-8"
                >
                  {pack.image ? (
                    <Image
                      src={pack.image}
                      alt={pack.name}
                      width={64}
                      height={64}
                      sizes="44px"
                      className="aspect-square size-10 shrink-0 rounded-xl object-cover sm:size-11"
                    />
                  ) : (
                    <span className="aspect-square size-10 shrink-0 rounded-xl bg-cream/10 sm:size-11" />
                  )}
                  <span className="min-w-0">
                    <span className="block truncate text-sm text-cream">{pack.name}</span>
                    <span className="mt-0.5 block text-[11px] tracking-[0.12em] text-cream/70 uppercase">
                      {pack.price}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
