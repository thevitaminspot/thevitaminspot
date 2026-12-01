import { NextResponse } from "next/server";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { listInfusions, listProducts } from "@/lib/data";

export type SearchItem = {
  id: string;
  type: "pack" | "drip";
  title: string;
  subtitle: string;
  href: string;
  price: number;
  image: string;
  keywords: string;
};

async function buildSearchIndex(): Promise<SearchItem[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.products, CACHE_TAGS.infusions);

  const [products, infusions] = await Promise.all([listProducts(), listInfusions()]);

  return [
    ...products.map((product) => ({
      id: `pack-${product.id}`,
      type: "pack" as const,
      title: product.name,
      subtitle: product.tagline || "Daily vitamin pack",
      href: `/shop/${product.slug}`,
      price: product.price,
      image: product.images[0]?.url ?? "",
      keywords: [
        product.name,
        product.tagline,
        product.description,
        ...product.benefits,
        ...product.ingredients,
      ]
        .join(" ")
        .toLowerCase(),
    })),
    ...infusions.map((drip) => ({
      id: `drip-${drip.id}`,
      type: "drip" as const,
      title: drip.name,
      subtitle: `${drip.durationMin} min · ${drip.tagline}`,
      href: `/infusions?drip=${drip.slug}`,
      price: drip.price,
      image: drip.image,
      keywords: [
        drip.name,
        drip.tagline,
        drip.description,
        "iv drip infusion lounge",
        ...drip.benefits,
        ...drip.ingredients,
      ]
        .join(" ")
        .toLowerCase(),
    })),
  ];
}

export async function GET() {
  const items = await buildSearchIndex();
  return NextResponse.json(
    { items },
    {
      headers: {
        "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      },
    },
  );
}
