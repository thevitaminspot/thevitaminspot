"use client";

import { useId, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Reveal } from "@/components/ui/reveal";
import { homeFaqs } from "@/lib/faqs";
import { site, whatsappHref } from "@/lib/site";

export function Faq() {
  const baseId = useId();
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section
      id="questions"
      className="faq-wash relative overflow-hidden px-5 py-24 md:px-8 md:py-32"
    >
      <div className="hairline pointer-events-none absolute inset-x-0 top-0 h-px opacity-80" aria-hidden />

      <div className="relative mx-auto grid max-w-6xl grid-cols-1 gap-14 lg:grid-cols-12 lg:items-start lg:gap-16">
        <Reveal className="min-w-0 lg:sticky lg:top-28 lg:col-span-4 lg:self-start">
          <p className="text-[11px] font-medium tracking-[0.26em] text-deep/60 uppercase">
            Questions
          </p>
          <h2 className="font-display mt-3.5 text-5xl font-light leading-[0.98] text-deep text-balance md:text-[3.5rem]">
            Before you <span className="italic">arrive.</span>
          </h2>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-deep/70 text-pretty sm:text-[0.95rem] sm:leading-7">
            Same-day delivery across Abuja, what happens in the studio, and how bookings work.
          </p>

          <div className="mt-10 border-t border-deep/15 pt-8">
            <p className="text-[10px] font-medium tracking-[0.26em] text-deep/55 uppercase">
              Private Concierge
            </p>
            <p className="mt-2.5 max-w-xs text-sm leading-relaxed text-deep/75">
              Unsure which pack or infusion suits you? Speak directly with our Abuja studio.
            </p>
            <div className="mt-6 flex flex-col items-start gap-4">
              <a
                href={whatsappHref("Hi The Vitamin Spot. I have a question before visiting.")}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-deep bg-deep px-6 py-3 text-[11px] font-medium tracking-[0.18em] text-cream uppercase shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-10px_rgba(11,44,33,0.42)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-[0.5px] hover:bg-deep-hover active:translate-y-0 active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep"
              >
                <span>Message Concierge</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.6} aria-hidden />
              </a>
              <a
                href={`tel:${site.phoneHref}`}
                className="group inline-flex items-center gap-2 text-xs font-medium tracking-[0.12em] text-deep/75 uppercase transition hover:text-deep focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-deep"
              >
                <span className="border-b border-deep/25 pb-0.5 transition group-hover:border-deep">
                  Call {site.phone}
                </span>
              </a>
            </div>
          </div>
        </Reveal>

        <Reveal delay={80} className="min-w-0 lg:col-span-8">
          <div className="border-t border-deep/15">
            {homeFaqs.map((faq, index) => {
              const isOpen = open === index;
              const panelId = `${baseId}-panel-${index}`;
              const buttonId = `${baseId}-button-${index}`;

              return (
                <div
                  key={faq.question}
                  className="border-b border-deep/15 transition-colors duration-300"
                >
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpen(isOpen ? null : index)}
                    className="group flex w-full items-start justify-between gap-6 py-7 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-deep sm:py-8"
                  >
                    <span className="flex min-w-0 items-baseline gap-4 sm:gap-7">
                      <span
                        className={`shrink-0 text-[11px] tracking-[0.2em] tabular-nums transition-colors duration-300 ${
                          isOpen ? "text-deep" : "text-deep/40 group-hover:text-deep/70"
                        }`}
                        aria-hidden
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span
                        className={`font-display text-[1.45rem] leading-[1.18] transition-colors duration-300 sm:text-[1.75rem] ${
                          isOpen ? "italic text-deep" : "text-deep/90 group-hover:text-deep"
                        }`}
                      >
                        {faq.question}
                      </span>
                    </span>

                    <span
                      aria-hidden
                      className="relative mt-2.5 flex size-5 shrink-0 items-center justify-center text-deep/65 transition-colors duration-300 group-hover:text-deep"
                    >
                      <span className="block h-px w-4 bg-current" />
                      <span
                        className={`absolute block h-4 w-px bg-current transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          isOpen ? "scale-y-0" : "scale-y-100"
                        }`}
                      />
                    </span>
                  </button>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    className="grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                    style={{
                      gridTemplateRows: isOpen ? "1fr" : "0fr",
                      opacity: isOpen ? 1 : 0,
                    }}
                  >
                    <div className="overflow-hidden">
                      <div className="pb-8 pl-[2.25rem] pr-6 sm:pb-9 sm:pl-[3.1rem] sm:pr-12">
                        <p className="max-w-xl text-sm leading-[1.85] text-deep/75 sm:text-[0.95rem]">
                          {faq.answer}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
