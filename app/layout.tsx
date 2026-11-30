import type { Metadata } from "next";
import localFont from "next/font/local";
import { StripCursorRefs } from "@/components/dev/strip-cursor-refs";
import { Providers } from "@/components/providers";
import { brand } from "@/lib/brand";
import { infusions } from "@/lib/catalog";
import { PRODUCTION_URL, site } from "@/lib/site";
import "./globals.css";

/** Canonical production origin for metadata, canonicals, and structured data. */
const metadataOrigin = PRODUCTION_URL;
const homepageUrl = `${PRODUCTION_URL}/`;


/** Self-hosted variable latin fonts — avoids next/font/google kit-URL build flake. */
const display = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin.woff2", weight: "300 700", style: "normal" },
    { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "300 700", style: "italic" },
  ],
  variable: "--font-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  fallback: ["Georgia", "Times New Roman", "serif"],
});

const sans = localFont({
  src: [{ path: "./fonts/jost-latin.woff2", weight: "300 700", style: "normal" }],
  variable: "--font-sans",
  display: "swap",
  adjustFontFallback: "Arial",
  fallback: ["-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(metadataOrigin),
  title: {
    default: `${site.name} · Abuja`,
    template: `%s · ${site.name}`,
  },
  description: site.description,
  keywords: [
    "The Vitamin Spot",
    "thevitaminspot",
    "TheVitaminSpot",
    "The Vitamin Spot Abuja",
    "vitamin packs Abuja",
    "supplements Abuja",
    "IV drips Abuja",
    "IV therapy Abuja",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
  applicationName: site.name,
  openGraph: {
    title: site.name,
    description: site.description,
    locale: "en_NG",
    type: "website",
    siteName: site.name,
  },
  twitter: {
    card: "summary_large_image",
    title: site.name,
    description: site.description,
  },
};

const organizationId = `${PRODUCTION_URL}/#organization`;
const businessId = `${PRODUCTION_URL}/#business`;
const logoUrl = `${PRODUCTION_URL}${brand.mark.src}`;

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: site.name,
      alternateName: ["thevitaminspot", "TheVitaminSpot", "The Vitamin Spot Abuja"],
      legalName: site.legalName,
      url: homepageUrl,
      logo: {
        "@type": "ImageObject",
        "@id": `${PRODUCTION_URL}/#logo`,
        url: logoUrl,
        contentUrl: logoUrl,
        width: brand.mark.width,
        height: brand.mark.height,
        caption: site.name,
      },
      image: logoUrl,
      sameAs: [site.instagram],
    },
    {
      "@type": "HealthAndBeautyBusiness",
      "@id": businessId,
      name: site.name,
      alternateName: ["thevitaminspot", "TheVitaminSpot", "The Vitamin Spot Abuja"],
      description: site.description,
      telephone: site.phone,
      email: site.email,
      url: homepageUrl,
      image: `${PRODUCTION_URL}${brand.logo.src}`,
      logo: { "@id": `${PRODUCTION_URL}/#logo` },
      parentOrganization: { "@id": organizationId },
      sameAs: [site.instagram],
      hasMap: site.address.mapUrl,
      areaServed: site.address.city,
      address: {
        "@type": "PostalAddress",
        streetAddress: `${site.address.line1}, ${site.address.line2}`,
        addressLocality: site.address.area,
        addressRegion: site.address.region,
        postalCode: site.address.postalCode,
        addressCountry: "NG",
      },
    },
    ...infusions.map((drip) => ({
      "@type": "Service",
      name: `${drip.name} IV drip`,
      description: drip.description,
      provider: { "@id": businessId },
      areaServed: site.address.city,
      url: `${PRODUCTION_URL}/infusions?drip=${drip.slug}`,
    })),
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://res.cloudinary.com" />
        <link rel="dns-prefetch" href="https://img.clerk.com" />
      </head>
      <body
        suppressHydrationWarning
        className={`${display.variable} ${sans.variable} bg-cream font-sans text-ink antialiased`}
      >
        {process.env.NODE_ENV === "development" ? (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `(function(){try{var k="data-cursor-ref",n=document;if(!n.documentElement)return;n.querySelectorAll("["+k+"]").forEach(function(el){el.removeAttribute(k);});}catch(e){}})();`,
              }}
            />
            <StripCursorRefs />
          </>
        ) : null}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
