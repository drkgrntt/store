import { GetServerSideProps } from "next";
import CollectionPage, {
  CollectionCard,
} from "../../components/CollectionPage";
import { fetchCatalog, productsInCollection } from "../../utils/catalog";
import { apiQuery } from "../../utils/serverApi";
import { imageAlt, MIN_COLLECTION_SIZE, slugify } from "../../utils/seo";

// A page for one tag, e.g. /collections/christmas. Nothing on the site links
// here: the sitemap is how search engines find these.
export default CollectionPage;

export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  const slug = String(params?.slug ?? "");

  const { categories } = await apiQuery<{ categories: { name: string }[] }>(
    "query CollectionTags { categories(list: true) { name } }"
  );
  const tag = categories.find((category) => slugify(category.name) === slug);
  if (!tag || tag.name.toLowerCase() === "feature") return { notFound: true };

  const products = productsInCollection(await fetchCatalog(tag.name), slug);
  if (products.length < MIN_COLLECTION_SIZE) return { notFound: true };

  const cards: CollectionCard[] = products.map((product) => {
    const image = product.images.find((i) => i.primary) ?? product.images[0];
    return {
      id: product.id,
      title: product.title,
      price: product.price,
      image: image?.url ?? null,
      alt: imageAlt(product.title, image),
    };
  });
  return { props: { name: tag.name, slug, products: cards } };
};
