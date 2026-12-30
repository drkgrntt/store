import { apiQuery } from "./serverApi";
import type { FeedProduct } from "./feed";
import { MIN_COLLECTION_SIZE, slugify } from "./seo";

const CATALOG = `
  query CatalogProducts($page: Float, $perPage: Float, $search: String, $tagSearch: Boolean) {
    products(active: true, page: $page, perPage: $perPage, search: $search, tagSearch: $tagSearch) {
      hasMore
      nextPage
      edges {
        id
        title
        price
        quantity
        isMadeToOrder
        updatedAt
        images {
          url
          title
          primary
        }
        categories {
          name
        }
      }
    }
  }
`;

export interface CatalogProduct {
  id: string;
  title: string;
  price: number;
  quantity: number;
  isMadeToOrder: boolean;
  updatedAt: string;
  images: { url: string; title: string | null; primary: boolean }[];
  categories: { name: string }[];
}

interface CatalogResult {
  products: {
    hasMore: boolean;
    nextPage: number | null;
    edges: CatalogProduct[];
  };
}

const CATALOG_TTL_MS = 5 * 60 * 1000;
const catalogCache = new Map<
  string,
  { expires: number; products: Promise<CatalogProduct[]> }
>();

async function loadCatalog(search?: string): Promise<CatalogProduct[]> {
  const products: CatalogProduct[] = [];
  let page: number | null = 0;
  while (page !== null) {
    const result: CatalogResult = await apiQuery<CatalogResult>(CATALOG, {
      page,
      perPage: 100,
      search,
      tagSearch: !!search,
    });
    products.push(...result.products.edges);
    page = result.products.hasMore ? result.products.nextPage : null;
  }
  return products;
}

// Every product a customer can buy, optionally narrowed by tag search. The API
// pages its answers, so keep asking until it says there's no more. Every
// product page, collection page and the sitemap reads the whole catalog, so the
// answer is kept in this server process for 5 minutes (stock shown on
// collection pages can be that stale). Failures aren't kept.
export function fetchCatalog(search?: string): Promise<CatalogProduct[]> {
  const key = search ?? "";
  const hit = catalogCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.products;
  const products = loadCatalog(search);
  catalogCache.set(key, { expires: Date.now() + CATALOG_TTL_MS, products });
  products.catch(() => {
    if (catalogCache.get(key)?.products === products) catalogCache.delete(key);
  });
  return products;
}

const FEED = `
  query FeedProducts($page: Float, $perPage: Float) {
    products(active: true, page: $page, perPage: $perPage) {
      hasMore
      nextPage
      edges {
        id
        title
        description
        price
        quantity
        isMadeToOrder
        images {
          url
          primary
        }
        categories {
          name
        }
      }
    }
  }
`;

// The same products as the catalog, with descriptions, for the Google feed.
export async function fetchFeedProducts(): Promise<FeedProduct[]> {
  const products: FeedProduct[] = [];
  let page: number | null = 0;
  while (page !== null) {
    const result: {
      products: {
        hasMore: boolean;
        nextPage: number | null;
        edges: FeedProduct[];
      };
    } = await apiQuery(FEED, { page, perPage: 100 });
    products.push(...result.products.edges);
    page = result.products.hasMore ? result.products.nextPage : null;
  }
  return products;
}

// "Feature" marks what's on the front page this season. It isn't a topic.
const INTERNAL_TAGS = new Set(["feature"]);

export interface Collection {
  slug: string;
  name: string;
  products: CatalogProduct[];
}

// Tag search is a substring match ("Acrylic" also finds "Acrylic Painting"),
// so keep only the products that really carry this tag.
export function productsInCollection(
  products: CatalogProduct[],
  slug: string,
): CatalogProduct[] {
  return products.filter((product) =>
    product.categories.some((category) => slugify(category.name) === slug),
  );
}

export function groupCollections(products: CatalogProduct[]): Collection[] {
  const bySlug = new Map<string, Collection>();
  for (const product of products) {
    for (const { name } of product.categories) {
      if (INTERNAL_TAGS.has(name.toLowerCase())) continue;
      const slug = slugify(name);
      if (!slug) continue;
      const collection = bySlug.get(slug) ?? { slug, name, products: [] };
      collection.products.push(product);
      bySlug.set(slug, collection);
    }
  }
  return [...bySlug.values()].filter(
    (collection) => collection.products.length >= MIN_COLLECTION_SIZE,
  );
}

export interface RelatedCollection {
  slug: string;
  name: string;
  overlap: number;
}

// Other collections that share pieces with this one, most shared first.
export function relatedCollections(
  products: CatalogProduct[],
  slug: string,
  collections: Collection[],
  limit = 8,
): RelatedCollection[] {
  const known = new Map(collections.map((c) => [c.slug, c.name]));
  const overlap = new Map<string, number>();
  for (const product of products) {
    const slugs = new Set(product.categories.map((c) => slugify(c.name)));
    for (const other of slugs) {
      if (other === slug || !known.has(other)) continue;
      overlap.set(other, (overlap.get(other) ?? 0) + 1);
    }
  }
  return [...overlap.entries()]
    .map(([s, count]) => ({ slug: s, name: known.get(s)!, overlap: count }))
    .sort((a, b) => b.overlap - a.overlap || a.name.localeCompare(b.name))
    .slice(0, limit);
}
