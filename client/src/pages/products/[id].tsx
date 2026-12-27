import { GetServerSideProps } from "next";
import ProductDetail from "../../components/ProductDetail";
import { apiQuery } from "../../utils/serverApi";
import { fetchCatalog, groupCollections } from "../../utils/catalog";
import { slugify } from "../../utils/seo";

// A product at its own address. The same ProductDetail the popup uses, so the
// two can't drift apart.
export default function ProductPage({
  collections,
}: {
  collections: { slug: string; name: string }[];
}) {
  return <ProductDetail standalone collections={collections} />;
}

// Sends a real 404 for a missing or inactive product (without it a bad id would
// render the "Not found" text with a 200 status), and finds which of the
// product's tags have a collection page to link to.
export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  try {
    const { product } = await apiQuery<{
      product: { id: string; categories: { name: string }[] } | null;
    }>(
      "query ProductExists($id: String!) { product(id: $id) { id categories { name } } }",
      { id: params?.id }
    );
    if (!product) return { notFound: true };

    // Only tags that have a collection page get a link, so none lead to a 404.
    const existing = groupCollections(await fetchCatalog());
    const tags = new Set(product.categories.map((c) => slugify(c.name)));
    const collections = existing
      .filter((c) => tags.has(c.slug))
      .map(({ slug, name }) => ({ slug, name }));
    return { props: { collections } };
  } catch (e) {
    // The API says "Invalid id" for a product that isn't there.
    if ((e as Error).message === "Invalid id") return { notFound: true };
    throw e;
  }
};
