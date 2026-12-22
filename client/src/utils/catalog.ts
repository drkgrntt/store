import { apiQuery } from "./serverApi";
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

// Every product a customer can buy, optionally narrowed by tag search. The API
// pages its answers, so keep asking until it says there's no more.
export async function fetchCatalog(search?: string): Promise<CatalogProduct[]> {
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
  slug: string
): CatalogProduct[] {
  return products.filter((product) =>
    product.categories.some((category) => slugify(category.name) === slug)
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
    (collection) => collection.products.length >= MIN_COLLECTION_SIZE
  );
}
