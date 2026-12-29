import { GetServerSideProps } from "next";
import { SITE_NAME } from "../utils/seo";
import { ProductList } from "../components/ProductList/ProductList";
import { fetchCatalog, groupCollections } from "../utils/catalog";
import { apiQuery } from "../utils/serverApi";

// The home page lists products and links to every collection page, so search
// engines (and shoppers) can reach them without the sitemap.
export default function Home({
  collections,
  banner,
}: {
  collections: { slug: string; name: string }[];
  banner: Banner | null;
}) {
  return (
    <>
      <ProductList collections={collections} banner={banner} />
      {/* Tells Google who the shop is (name and logo) so
          the brand can show with its logo in results. */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            url: process.env.NEXT_PUBLIC_APP_URL,
            logo: `${process.env.NEXT_PUBLIC_APP_URL}/images/logo.jpg`,
          }),
        }}
      />
    </>
  );
}

// The home banner's words come from the content entry tagged "Banner", which
// Ceanne can edit in the admin like the FAQ. Without one, the page keeps its
// default heading and tagline.
export type Banner = { title: string | null; detail: string };

async function loadBanner(): Promise<Banner | null> {
  const { contents } = await apiQuery<{
    contents: {
      title: string | null;
      detail: string;
      categories: { name: string }[];
    }[];
  }>(
    "query Banner($search: String) { contents(search: $search) { title detail categories { name } } }",
    { search: "Banner" },
  );
  // The search matches part of a tag name, so keep exact "Banner" tags only.
  const entry = contents.find((c) =>
    c.categories.some((cat) => cat.name.trim().toLowerCase() === "banner"),
  );
  if (!entry) return null;
  return {
    title: entry.title?.trim() || null,
    // Keep it short so a long entry can't push the products off the screen.
    detail: entry.detail.trim().slice(0, 240),
  };
}

type CollectionLink = { slug: string; name: string };

// Walking the whole catalog is the costly part, so keep the result in server
// memory for a few minutes. (Not a Cache-Control header: this page can render
// signed-in content, which a shared cache must never serve to someone else.)
const TTL_MS = 5 * 60 * 1000;
let cached: { at: number; value: CollectionLink[] } | null = null;

async function loadCollections(): Promise<CollectionLink[]> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  // Same rule as the sitemap and the collection pages, so no link 404s.
  const value = groupCollections(await fetchCatalog())
    // Order: collections holding the most "Feature"-tagged pieces first (the
    // tag Ceanne already uses for what's in season), then biggest, then A-Z.
    .map((c) => ({
      c,
      featured: c.products.filter((p) =>
        p.categories.some((cat) => cat.name.trim().toLowerCase() === "feature"),
      ).length,
    }))
    .sort(
      (a, b) =>
        b.featured - a.featured ||
        b.c.products.length - a.c.products.length ||
        a.c.name.localeCompare(b.c.name),
    )
    .map(({ c }) => ({ slug: c.slug, name: c.name }));
  cached = { at: Date.now(), value };
  return value;
}

export const getServerSideProps: GetServerSideProps = async () => {
  // Each part fails on its own: the grid works without the row or the banner.
  const [collections, banner] = await Promise.all([
    loadCollections().catch(() => []),
    loadBanner().catch(() => null),
  ]);
  return { props: { collections, banner } };
};
