import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/ui/reveal";
import { formatNaira } from "@/lib/money";
import type { CatalogInfusion, CatalogProduct } from "@/lib/catalog";
import { site, whatsappHref } from "@/lib/site";

function packIndex(index: number) {
  return String(index + 1).padStart(2, "0");
}

export function ProductStories({ products }: { products: CatalogProduct[] }) {
  return (
    <section id="the-range" className="range-wash px-5 py-20 md:px-8 md:py-28">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div className="max-w-xl">
              <p className="text-[11px] tracking-[0.26em] text-deep/65 uppercase">In the shop</p>
              <h2 className="font-display mt-3 text-5xl font-light leading-[1] text-deep md:text-6xl lg:text-[4.25rem]">
                The <span className="italic">packs.</span>
              </h2>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-deep/70">
                Take-home formulas you can open tonight. Each one below is a complete pack — open it
                for how to take it.
              </p>
            </div>
            <Link
              href="/shop"
              className="shrink-0 text-xs font-medium tracking-[0.15em] text-deep/75 uppercase transition hover:text-deep focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-deep"
            >
              See all packs
            </Link>
          </div>
        </Reveal>
      </div>

      {products.length === 0 ? (
        <p className="mx-auto mt-10 max-w-6xl text-sm text-deep/60">
          Nothing listed yet. Check back soon.
        </p>
      ) : (
        <div className="mx-auto mt-16 max-w-6xl space-y-20 md:mt-20 md:space-y-28">
          {products.map((product, index) => {
            const image = product.images[0]?.url;
            const poster = product.images[1]?.url ?? image;
            const details = product.benefits.length > 0 ? product.benefits : product.ingredients;
            const hasDiscount = product.compareAtPrice && product.compareAtPrice > product.price;

            return (
              <Reveal key={product.id} delay={(index % 4) * 80}>
                <article className="grid items-center gap-10 md:grid-cols-12 lg:gap-14">
                  <div className={`relative md:col-span-7 ${index % 2 ? "md:order-2" : ""}`}>
                    <div className="relative overflow-hidden rounded-2xl border border-deep/10 bg-tint/40">
                      {image ? (
                        <Image
                          src={image}
                          alt={product.images[0]?.alt || product.name}
                          width={1100}
                          height={800}
                          sizes="(min-width: 1024px) 58vw, (min-width: 768px) 70vw, 100vw"
                          className="aspect-[5/4] w-full object-cover"
                        />
                      ) : (
                        <div className="aspect-[5/4] w-full bg-tint/60" />
                      )}
                      {hasDiscount ? (
                        <div className="absolute top-4 left-4 rounded-full bg-deep px-3 py-1 text-[10px] font-medium tracking-wider text-cream uppercase">
                          On offer
                        </div>
                      ) : null}
                    </div>

                    {poster && poster !== image ? (
                      <div
                        className={`absolute -bottom-5 hidden w-36 overflow-hidden rounded-xl border-4 border-cream md:block ${
                          index % 2 ? "-left-6" : "-right-6"
                        }`}
                      >
                        <Image
                          src={poster}
                          alt=""
                          width={240}
                          height={300}
                          sizes="144px"
                          className="aspect-[3/4] w-full object-cover"
                        />
                      </div>
                    ) : null}
                  </div>

                  <div
                    className={`flex flex-col md:col-span-5 ${
                      index % 2 ? "md:order-1 md:pr-2 lg:pr-6" : "md:pl-2 lg:pl-6"
                    }`}
                  >
                    <p className="text-[11px] tracking-[0.22em] text-deep/65 uppercase">
                      Pack {packIndex(index)}
                    </p>

                    <h3 className="font-display mt-3 text-4xl font-normal leading-[1.02] text-deep md:text-[2.75rem] lg:text-[3.1rem]">
                      {product.name}
                    </h3>

                    <p className="mt-3 max-w-sm text-sm leading-relaxed text-deep/70">
                      {product.tagline}
                    </p>

                    {details.length > 0 ? (
                      <ul className="mt-8 max-w-sm space-y-4">
                        {details.slice(0, 3).map((detail) => {
                          const split = detail.indexOf(":");
                          const label =
                            split > 0 && split < 42 ? detail.slice(0, split).trim() : null;
                          const body = label ? detail.slice(split + 1).trim() : detail;

                          return (
                            <li key={detail} className="flex gap-3">
                              <span
                                className="mt-[0.55rem] size-1.5 shrink-0 rounded-full bg-sage/80"
                                aria-hidden
                              />
                              <span className="min-w-0 text-sm leading-relaxed text-deep/70">
                                {label ? (
                                  <>
                                    <span className="font-medium text-deep">{label}</span>
                                    {body ? (
                                      <span className="text-deep/60"> — {body}</span>
                                    ) : null}
                                  </>
                                ) : (
                                  body
                                )}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}

                    <div className="mt-9 flex flex-wrap items-end justify-between gap-4">
                      <div className="flex items-baseline gap-2.5">
                        <p className="font-display text-3xl tracking-tight text-deep">
                          {formatNaira(product.price)}
                        </p>
                        {hasDiscount ? (
                          <p className="text-sm text-deep/60 line-through">
                            {formatNaira(product.compareAtPrice!)}
                          </p>
                        ) : null}
                        <span className="text-[11px] tracking-[0.12em] text-deep/65 uppercase">
                          each
                        </span>
                      </div>
                      <Link
                        href={`/shop/${product.slug}`}
                        className="group inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep bg-deep px-5 py-3 text-[11px] font-medium tracking-[0.16em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.45)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep"
                      >
                        <span>See this pack</span>
                        <span
                          className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-cream/15 text-[11px] transition-transform duration-200 group-hover:translate-x-0.5"
                          aria-hidden
                        >
                          →
                        </span>
                      </Link>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function WalkIn({ drips = [] }: { drips?: CatalogInfusion[] }) {
  const featuredDrips = (
    drips.some((item) => item.featured) ? drips.filter((item) => item.featured) : drips
  ).slice(0, 4);

  return (
    <section
      id="studio"
      className="hero-stage relative overflow-hidden px-5 py-24 text-cream md:px-8 md:py-32"
    >
      <div className="hairline pointer-events-none absolute inset-x-0 top-0 h-px opacity-30" aria-hidden />

      <div className="mx-auto max-w-6xl">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <Reveal className="min-w-0 lg:col-span-5">
            <figure className="mx-auto max-w-md lg:mx-0 lg:max-w-none">
              <div className="hero-arch relative aspect-[4/5] w-full overflow-hidden border border-champagne/20 bg-deep/40 shadow-[0_24px_60px_rgba(0,0,0,0.28)]">
                <Image
                  src="/images/lifestyle/lounge-booking.jpg"
                  alt="Sunlit private IV infusion chair inside The Vitamin Spot studio in Abuja"
                  fill
                  sizes="(min-width: 1024px) 42vw, (min-width: 640px) 448px, 92vw"
                  className="object-cover object-center"
                />
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-deep/80 via-deep/25 to-transparent"
                  aria-hidden
                />
                <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 border-t border-champagne/20 pt-3.5 text-[10px] tracking-[0.22em] text-champagne/90 uppercase">
                  <span>The Studio · CBD</span>
                  <span>Nurse-Led</span>
                </div>
              </div>
            </figure>
          </Reveal>

          <Reveal delay={90} className="min-w-0 lg:col-span-7 lg:pl-4">
            <p className="text-[11px] font-medium tracking-[0.26em] text-champagne uppercase">
              The Studio · {site.address.area}, {site.address.city}
            </p>
            <h2 className="font-display mt-4 text-5xl font-light leading-[0.98] text-cream text-balance sm:text-6xl lg:text-[4.25rem]">
              A quiet room <span className="italic text-champagne">for your infusion.</span>
            </h2>
            <p className="mt-5 max-w-lg text-sm leading-relaxed text-cream/80 text-pretty sm:text-[0.95rem] sm:leading-7">
              Settle into a sunlit private chair for an unhurried hour while a registered nurse
              prepares and oversees your drip. Walk in at your leisure, or reserve ahead so your
              formula is waiting on arrival.
            </p>

            <dl className="mt-9 divide-y divide-champagne/15 border-y border-champagne/15 text-sm">
              <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                <dt className="text-[10px] font-medium tracking-[0.24em] text-champagne/75 uppercase">
                  Location
                </dt>
                <dd className="text-cream/90">
                  <a
                    href={site.address.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-baseline gap-1.5 underline decoration-champagne/30 underline-offset-4 transition hover:text-champagne hover:decoration-champagne"
                  >
                    <span>{site.address.line1}</span>
                    <ArrowUpRight className="size-3.5 shrink-0 translate-y-0.5 text-champagne/75" strokeWidth={1.5} aria-hidden />
                  </a>
                  <span className="text-cream/60"> · {site.address.area}</span>
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                <dt className="text-[10px] font-medium tracking-[0.24em] text-champagne/75 uppercase">
                  Session
                </dt>
                <dd className="text-cream/90">
                  45–75 minutes <span className="text-cream/60">· Private in-chair care with a registered nurse</span>
                </dd>
              </div>
              <div className="grid grid-cols-1 gap-1 py-4 sm:grid-cols-[7.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4">
                <dt className="text-[10px] font-medium tracking-[0.24em] text-champagne/75 uppercase">
                  Arrival
                </dt>
                <dd className="text-cream/90">
                  Walk-ins welcome <span className="text-cream/60">· Or reserve a set time online</span>
                </dd>
              </div>
            </dl>

            <div className="mt-9 flex flex-wrap items-center gap-3.5">
              <Button href="/infusions" variant="cream" className="min-h-12 px-7">
                Reserve a Chair
              </Button>
              <a
                href={whatsappHref("Hi The Vitamin Spot. I'd like to visit the studio for an IV drip.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-champagne/35 bg-white/[0.04] px-6 py-3 text-[11px] font-medium tracking-[0.18em] text-cream uppercase backdrop-blur-xs transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:border-cream hover:bg-cream hover:text-deep active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream"
              >
                Message Concierge
              </a>
            </div>
          </Reveal>
        </div>

        <Reveal delay={140} className="mt-20 border-t border-champagne/15 pt-14 md:mt-24 md:pt-16">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-medium tracking-[0.26em] text-champagne/80 uppercase">
                In-Studio IV Menu
              </p>
              <h3 className="font-display mt-2 text-3xl font-light leading-tight text-cream sm:text-4xl">
                Signature <span className="italic text-champagne">infusions.</span>
              </h3>
            </div>
            <Link
              href="/infusions"
              className="group inline-flex shrink-0 items-center gap-2 text-[11px] font-medium tracking-[0.2em] text-champagne uppercase transition hover:text-cream focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream"
            >
              <span>View full menu {drips.length > 0 ? `(${drips.length})` : ""}</span>
              <ArrowRight
                className="size-3.5 transition-transform duration-300 group-hover:translate-x-1"
                strokeWidth={1.5}
                aria-hidden
              />
            </Link>
          </div>

          {featuredDrips.length > 0 ? (
            <ul className="mt-8 grid grid-cols-1 border-t border-champagne/15 md:grid-cols-2 md:gap-x-12">
              {featuredDrips.map((drip, index) => (
                <li key={drip.id} className="border-b border-champagne/15">
                  <Link
                    href={`/infusions?drip=${drip.slug}`}
                    className="group flex items-start justify-between gap-5 py-6 transition duration-300 hover:px-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-cream"
                  >
                    <div className="flex min-w-0 items-baseline gap-4">
                      <span
                        className="shrink-0 text-[11px] tracking-[0.18em] text-champagne/55 tabular-nums"
                        aria-hidden
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                          <span className="font-display text-2xl font-normal leading-tight text-cream transition-colors group-hover:text-champagne sm:text-[1.75rem]">
                            {drip.name}
                          </span>
                          <span className="text-[10px] tracking-[0.2em] text-champagne/65 uppercase">
                            {drip.durationMin} min
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-xs leading-relaxed text-cream/65 sm:text-sm">
                          {drip.tagline}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2.5 pt-1">
                      <span className="font-display text-xl text-champagne tabular-nums sm:text-2xl">
                        {formatNaira(drip.price)}
                      </span>
                      <ArrowUpRight
                        className="size-4 text-champagne/45 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-champagne"
                        strokeWidth={1.4}
                        aria-hidden
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-8 border-y border-champagne/15 py-8 text-sm text-cream/75">
              Walk in or message our concierge on WhatsApp for today&apos;s infusion menu.
            </div>
          )}

          <p className="mt-6 text-xs tracking-[0.04em] text-cream/55">
            Online reservations hold your chair with a booking fee applied in full toward your
            infusion.
          </p>
        </Reveal>
      </div>
    </section>
  );
}
