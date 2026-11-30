import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cache-tags";
import { listProducts } from "@/lib/data";
import { PRODUCTION_URL } from "@/lib/site";

async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("hours");
  cacheTag(CACHE_TAGS.products);

  const products = await listProducts();
  const generatedAt = new Date();

  const staticRoutes: MetadataRoute.Sitemap = [
    "/",
    "/shop",
    "/infusions",
    "/contact",
    "/terms",
    "/shipping",
    "/refunds",
    "/privacy",
  ].map((path) => {
    const isPolicy = ["/terms", "/shipping", "/refunds", "/privacy"].includes(path);
    return {
      url: `${PRODUCTION_URL}${path}`,
      lastModified: generatedAt,
      changeFrequency: path === "/" ? "weekly" : "monthly",
      priority: path === "/" ? 1 : isPolicy ? 0.4 : 0.8,
    };
  });

  return [
    ...staticRoutes,
    ...products.map((product) => ({
      url: `${PRODUCTION_URL}/shop/${product.slug}`,
      lastModified: generatedAt,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    })),
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemap();
}
