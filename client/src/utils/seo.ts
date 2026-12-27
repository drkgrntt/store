export const SITE_NAME = "Midwest Daisy Collective";

// A collection page with fewer pieces than this would be too thin to be worth
// a search result, so it isn't built or listed in the sitemap.
export const MIN_COLLECTION_SIZE = 3;

// "Cinco de Mayo" -> "cinco-de-mayo". Tags are the only thing a collection is
// built from, so the address has to be derived from the name, both ways.
export const slugify = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export const toHttps = (url?: string | null) =>
  url ? url.replace(/^http:\/\//, "https://") : undefined;

export const availability = (product: {
  quantity: number;
  isMadeToOrder: boolean;
}) =>
  product.quantity > 0 || product.isMadeToOrder
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";

// Alt text for the Nth photo of a product. An empty title counts as missing:
// `??` let "" through, which left some photos with no alt text at all.
export const imageAlt = (
  productTitle: string,
  image?: { title?: string | null },
  index = 0
) =>
  image?.title?.trim() ||
  (index > 0 ? `${productTitle} (photo ${index + 1})` : productTitle);

export const TAGLINE =
  "Small-batch colorful and quirky earrings (and a few things in between)";

// Meta descriptions read best under about 155 characters. Cut at a word, not
// in the middle of one.
export const trimDescription = (text: string, max = 155) => {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" ")) || cut;
  return `${atWord.replace(/[\s.,;:!-]+$/, "")}…`;
};

export const isBuyable = (product: {
  quantity: number;
  isMadeToOrder: boolean;
}) => product.quantity > 0 || product.isMadeToOrder;

export const breadcrumbJsonLd = (crumbs: { name: string; url: string }[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((crumb, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name: crumb.name,
    item: crumb.url,
  })),
});
