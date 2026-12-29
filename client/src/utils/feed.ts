import { isBuyable, SITE_NAME, toHttps } from "./seo";

export interface FeedProduct {
  id: string;
  title: string;
  description: string;
  price: number; // cents
  quantity: number;
  isMadeToOrder: boolean;
  images: { url: string; primary: boolean }[];
  categories: { name: string }[];
}

const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// Strip anything XML 1.0 forbids (stray control characters from pasted text
// would make the whole feed unparseable) and collapse whitespace.
const clean = (text: string) =>
  text
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const cut = (text: string, max: number) =>
  text.length <= max ? text : text.slice(0, max - 1).trimEnd() + "…";

const tag = (name: string, value: string) =>
  `<${name}>${escapeXml(value)}</${name}>`;

const EARRINGS_CATEGORY = "Apparel & Accessories > Jewelry > Earrings";

// One item per product a customer can buy right now. Sold-out pieces are left
// out (one-of-a-kind work that is gone shouldn't be advertised), and shipping
// and tax are set in Merchant Center, not here, so they can't disagree with it.
export function buildFeed(baseUrl: string, products: FeedProduct[]) {
  const base = baseUrl.replace(/\/+$/, "");
  const items = products
    .filter(isBuyable)
    .map((product) => {
      const images = [...product.images]
        .sort((a, b) => Number(b.primary) - Number(a.primary))
        .map((image) => toHttps(image.url))
        .filter((url): url is string => !!url);
      // Google needs a main photo and a description; without them the item
      // would only be rejected, so skip it here.
      const description = clean(product.description || "");
      if (!images.length || !description) return null;

      const types = product.categories
        .map((c) => c.name.trim())
        .filter((name) => name && name.toLowerCase() !== "feature");
      const isEarrings = /earring/i.test(product.title);

      return [
        "<item>",
        tag("g:id", product.id),
        tag("g:title", cut(clean(product.title), 150)),
        tag("g:description", cut(description, 5000)),
        tag("g:link", `${base}/products/${product.id}`),
        tag("g:image_link", images[0]),
        ...images
          .slice(1, 11)
          .map((url) => tag("g:additional_image_link", url)),
        tag("g:price", `${(product.price / 100).toFixed(2)} USD`),
        tag("g:availability", "in_stock"),
        tag("g:condition", "new"),
        tag("g:brand", SITE_NAME),
        // Handmade pieces have no barcode or manufacturer part number.
        tag("g:identifier_exists", "no"),
        isEarrings ? tag("g:google_product_category", EARRINGS_CATEGORY) : "",
        types.length
          ? tag("g:product_type", types.slice(0, 3).join(" > "))
          : "",
        "</item>",
      ].join("");
    })
    .filter(Boolean)
    .join("");

  return (
    `<?xml version="1.0" encoding="UTF-8"?>` +
    `<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>` +
    `${tag("title", SITE_NAME)}${tag("link", base)}` +
    `${tag("description", "Handmade earrings and accessories")}` +
    `${items}</channel></rss>`
  );
}
