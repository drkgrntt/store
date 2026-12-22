import { GetServerSideProps } from "next";
import ProductDetail from "../../components/ProductDetail";
import { apiQuery } from "../../utils/serverApi";

// A product at its own address. The same ProductDetail the popup uses, so the
// two can't drift apart.
export default function ProductPage() {
  return <ProductDetail />;
}

// Only here to send a real 404 for a missing or inactive product. Without it a
// bad id would render the "Not found" text with a 200 status.
export const getServerSideProps: GetServerSideProps = async ({ params }) => {
  try {
    const { product } = await apiQuery<{ product: { id: string } | null }>(
      "query ProductExists($id: String!) { product(id: $id) { id } }",
      { id: params?.id }
    );
    if (!product) return { notFound: true };
  } catch (e) {
    // The API says "Invalid id" for a product that isn't there.
    if ((e as Error).message === "Invalid id") return { notFound: true };
    throw e;
  }
  return { props: {} };
};
