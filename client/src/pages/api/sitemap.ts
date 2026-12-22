import type { NextApiRequest, NextApiResponse } from "next";
import { fetchCatalog, groupCollections } from "../../utils/catalog";
import { buildSitemap, SitemapEntry } from "../../utils/sitemap";

const latest = (dates: string[]) =>
  new Date(Math.max(...dates.map((d) => new Date(d).getTime()))).toISOString();

// Served at /sitemap.xml (see the rewrite in next.config.js).
export default async function handler(
  _req: NextApiRequest,
  res: NextApiResponse
) {
  try {
    const products = await fetchCatalog();
    const entries: SitemapEntry[] = [
      { path: "/" },
      ...groupCollections(products).map((collection) => ({
        path: `/collections/${collection.slug}`,
        lastModified: latest(collection.products.map((p) => p.updatedAt)),
      })),
      ...products.map((product) => ({
        path: `/products/${product.id}`,
        lastModified: new Date(product.updatedAt).toISOString(),
      })),
    ];

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, max-age=600");
    res.status(200).send(buildSitemap(process.env.NEXT_PUBLIC_APP_URL!, entries));
  } catch (e) {
    // A broken sitemap must not be cached or mistaken for an empty one.
    console.error("sitemap failed:", (e as Error).message);
    res.status(503).send("Sitemap unavailable");
  }
}
