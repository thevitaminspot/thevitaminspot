import type { Metadata } from "next";
import { Faq } from "@/components/home/faq";
import { ProductStories, WalkIn } from "@/components/home/home-sections";
import { Hero } from "@/components/home/hero";
import { listFeaturedProducts, listInfusions } from "@/lib/data";
import { faqJsonLd, homeFaqs } from "@/lib/faqs";
import { PRODUCTION_URL, site } from "@/lib/site";

export const metadata: Metadata = {
  title: {
    absolute: `${site.name} — Vitamin packs and IV drips in Abuja`,
  },
  description: site.description,
  alternates: { canonical: "/" },
};

/** Google Search Site Name structured data — must live on the homepage only. */
const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${PRODUCTION_URL}/#website`,
  name: site.name,
  alternateName: ["The Vitamin Spot Abuja", "Vitamin Spot"],
  url: `${PRODUCTION_URL}/`,
  inLanguage: site.locale,
  publisher: { "@id": `${PRODUCTION_URL}/#organization` },
};

function nairaLabel(kobo: number) {
  const amount = Math.round(kobo / 100).toString();
  return `₦${amount.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export default async function HomePage() {
  const [featured, drips] = await Promise.all([listFeaturedProducts(), listInfusions()]);

  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(websiteJsonLd).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(faqJsonLd(homeFaqs)).replace(/</g, "\\u003c"),
        }}
      />
      <Hero
        packs={featured.map((product) => ({
          href: `/shop/${product.slug}`,
          name: product.name,
          price: nairaLabel(product.price),
          image: product.images[0]?.url ?? "",
        }))}
      />
      <ProductStories products={featured} />
      <WalkIn drips={drips} />
      <Faq />
    </main>
  );
}
