import type { NextApiRequest, NextApiResponse } from "next";
import { fetchFeedProducts } from "../../utils/catalog";
import { buildFeed } from "../../utils/feed";

// Served at /feed.xml (see the rewrite in next.config.js). The product feed
// Google Merchant Center reads for free listings in Google Shopping.
export default async function handler(
  _req: NextApiRequest,
  res: NextApiResponse,
) {
  try {
    const products = await fetchFeedProducts();
    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, s-maxage=3600, max-age=600");
    res.status(200).send(buildFeed(process.env.NEXT_PUBLIC_APP_URL!, products));
  } catch (e) {
    // A broken feed must not be cached or mistaken for an empty one, which
    // Merchant Center would read as "every product removed".
    console.error("feed failed:", (e as Error).message);
    res.status(503).send("Feed unavailable");
  }
}
