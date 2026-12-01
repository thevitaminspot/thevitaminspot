import { ContactChannelGrid } from "@/components/contact/contact-icons";
import { ContactForm } from "@/components/contact/contact-form";
import { site, whatsappHref } from "@/lib/site";

export const metadata = {
  title: "Contact",
  description: `Visit, call, or write to The Vitamin Spot in Abuja. ${site.address.label}. WhatsApp, email, and walk-ins welcome.`,
  alternates: { canonical: "/contact" },
};

export default function ContactPage() {
  return (
    <main className="mx-auto grid max-w-6xl items-start gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,24rem)] lg:gap-16">
      <div>
        <p className="text-[11px] tracking-[0.22em] text-deep/45 uppercase">Contact</p>
        <h1 className="font-display mt-3 text-5xl leading-[0.95] text-deep md:text-6xl">
          Come by, or write.
        </h1>
        <p className="mt-4 max-w-md text-sm leading-7 text-deep/70 md:text-base">
          Walk in, or send a note. If you want a chair waiting, message us first.
        </p>

        <div className="mt-8 max-w-md rounded-2xl border border-deep/10 bg-ivory/85 px-5 py-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)]">
          <p className="text-[10px] font-medium tracking-[0.2em] text-deep/45 uppercase">Visit</p>
          <a
            href={site.address.mapUrl}
            className="mt-1.5 block text-sm leading-relaxed text-deep transition hover:text-deep/75"
          >
            {site.address.full}
          </a>
        </div>

        <ContactChannelGrid includeCall className="mt-10" />

        <a
          href={whatsappHref("Hello The Vitamin Spot.", site.whatsappUs)}
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-deep/12 bg-ivory px-4 py-2 text-xs text-deep/70 shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-deep/30 hover:bg-white hover:text-deep active:scale-[0.98]"
        >
          <span className="text-[10px] font-medium tracking-[0.18em] text-deep/50 uppercase">
            US line
          </span>
          <span aria-hidden>·</span>
          <span className="font-medium text-deep">+1 312 998-0147</span>
        </a>
      </div>
      <ContactForm />
    </main>
  );
}
