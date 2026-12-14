export const CACHE_TAGS = {
  products: "products",
  infusions: "infusions",
  categories: "categories",
  zones: "zones",
} as const;

export function productCacheTag(slug: string) {
  return `product:${slug}`;
}
