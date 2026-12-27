import { GetServerSideProps } from "next";
import CollectionPage, {
  CollectionCard,
} from "../../components/CollectionPage";
import {
  fetchCatalog,
  groupCollections,
  productsInCollection,
  relatedCollections,
} from "../../utils/catalog";
import { imageAlt, isBuyable } from "../../utils/seo";

// A page for one tag, e.g. /collections/christmas. Nothing on the site links
// here: the sitemap is how search engines find these.
export default CollectionPage;

export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  const slug = String(params?.slug ?? "");

  // groupCollections drops internal tags ("Feature") and collections too small
  // to be worth a page, the same rule the sitemap uses.
  const catalog = await fetchCatalog();
  const collections = groupCollections(catalog);
  const collection = collections.find((c) => c.slug === slug);
  if (!collection) return { notFound: true };
  const products = productsInCollection(collection.products, slug);

  const cards: CollectionCard[] = products
    .map((product) => {
      const image = product.images.find((i) => i.primary) ?? product.images[0];
      return {
        id: product.id,
        title: product.title,
        price: product.price,
        image: image?.url ?? null,
        alt: imageAlt(product.title, image),
        inStock: product.quantity > 0,
        madeToOrder: product.isMadeToOrder,
        available: isBuyable(product),
      };
    })
    // Pieces you can buy first, sold out last (sort is stable).
    .sort((a, b) => Number(b.available) - Number(a.available));

  return {
    props: {
      name: collection.name,
      slug,
      products: cards,
      related: relatedCollections(products, slug, collections),
    },
  };
};
