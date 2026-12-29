import { availability, imageAlt, toHttps, TAGLINE } from "../../utils/seo";
import { FC, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { gql, useQuery } from "@apollo/client";
import { Category, Product } from "../../types/Product";
import Loader from "../Loader";
import { combineClasses, priceToCurrency, substring } from "../../utils";
import Selectable from "../Selectable";
import { useUser } from "../../hooks/useUser";
import styles from "./ProductList.module.scss";
import { FaChevronLeft, FaChevronRight, FaPen } from "react-icons/fa";
import Link from "next/link";
import { useModal } from "../../hooks/useModal";
import { useCart } from "../../providers/cart";
import { useRouter } from "next/router";
import { Paginated } from "../../types/util";
import Button, { ClickStateRef } from "../Button";
import Input from "../Input";
import { useDebounce } from "../../hooks/useDebounce";
import { optimizeImage } from '../../utils/optimizeImage'

// How many collection chips show above the grid; the rest sit in a disclosure.
const TOP_COLLECTIONS = 12;

interface Props {
  adminView?: boolean;
  // Collections that have a page, so the home page can link to each.
  collections?: { slug: string; name: string }[];
  // Editable words for the intro banner (see pages/index.tsx).
  banner?: { title: string | null; detail: string } | null;
}

const PRODUCTS = gql`
  query Products(
    $active: Boolean
    $page: Float
    $perPage: Float
    $search: String
    $tagSearch: Boolean
  ) {
    products(
      active: $active
      page: $page
      perPage: $perPage
      search: $search
      tagSearch: $tagSearch
    ) {
      hasMore
      nextPage
      edges {
        id
        title
        description
        price
        quantity
        isMadeToOrder
        isActive
        createdAt
        updatedAt
        images {
          id
          url
          title
          description
          primary
          createdAt
          updatedAt
        }
      }
    }
  }
`;

const CATEGORIES = gql`
  query Categories {
    categories(list: true) {
      id
      name
    }
  }
`;

export const ProductList: FC<Props> = ({ adminView, collections, banner }) => {
  const { query, replace, asPath } = useRouter();
  const [isDropdown, setIsDropdown] = useState(true);

  const { data, loading, fetchMore, variables, refetch, previousData } =
    useQuery<{
      products: Paginated<Product>;
    }>(PRODUCTS, {
      variables: {
        // perPage: 1,
        search: query.search,
        active: !adminView ? true : undefined,
        tagSearch: isDropdown,
      },
    });
  const { data: { categories = [] } = {} } = useQuery<{
    categories: Category[];
  }>(CATEGORIES);

  const enableButtonRef = useRef<ClickStateRef>();

  const debouncedSearch = useDebounce(refetch);
  useEffect(debouncedSearch, [query.search]);

  const loadMore = async () => {
    await fetchMore({
      variables: {
        search: query.search,
        page: data?.products.nextPage,
        perPage: variables?.perPage,
        active: variables?.active,
      },
    });
    enableButtonRef.current?.();
  };

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    brand: {
      "@type": "Brand",
      name: "Midwest Daisy Collective",
    },
    description:
      "Small-batch colorful and quirky earrings (and a few things in between)",
    url: `${process.env.NEXT_PUBLIC_APP_URL}${asPath}`,
    numberOfItems: (data?.products.edges.length ?? 0).toString(),
    itemListElement: data?.products.edges.map((product) => ({
      "@type": "Product",
      image: toHttps(
        (product.images.find((i) => i.primary) ?? product.images[0])?.url
      ),
      url: `${process.env.NEXT_PUBLIC_APP_URL}/products/${product.id}`,
      name: product.title,
      offers: {
        priceCurrency: "USD",
        "@type": "Offer",
        price: (product.price / 100).toFixed(2),
        availability: availability(product),
      },
    })),
  };

  return (
    <>
      {!adminView && (
        // The site header already holds the page's h1, so this is an h2.
        <header className={styles.intro}>
          <h2>{banner?.title || "Handmade earrings, one pair at a time"}</h2>
          <p>{banner ? banner.detail : `${TAGLINE}.`}</p>
        </header>
      )}
      <Input
        isClearable
        className={styles.search}
        value={query.search as string}
        onChange={(event) =>
          replace(
            { query: { ...query, search: event.target.value || [] } },
            undefined,
            { scroll: false }
          )
        }
        name="search"
        label="Search"
        placeholder={isDropdown ? "Categories" : "Polymer Clay"}
        type={isDropdown ? "select" : "text"}
        options={
          isDropdown
            ? categories.map((c) => ({ value: c.name, text: c.name }))
            : undefined
        }
        action={{
          text: isDropdown ? "Custom Search" : "View Categories",
          handler: () => setIsDropdown((prev) => !prev),
        }}
      />
      {!!query.search && !loading && data && (
        <p role="status" className="sr-only">
          {data.products.edges.length}
          {data.products.hasMore ? "+" : ""} products found
        </p>
      )}
      {!adminView && !!collections?.length && !query.search && (
        <nav aria-labelledby="shop-collections" className={styles.collections}>
          <h2 id="shop-collections">Shop by collection</h2>
          <ul>
            {collections.slice(0, TOP_COLLECTIONS).map((collection) => (
              <li key={collection.slug}>
                <Link
                  href={`/collections/${collection.slug}`}
                  className={styles.chip}
                >
                  {collection.name}
                </Link>
              </li>
            ))}
          </ul>
          {collections.length > TOP_COLLECTIONS && (
            // Closed on screen but still in the page, so every link stays
            // crawlable without pushing the products down.
            <details className={styles.moreCollections}>
              <summary>
                More collections ({collections.length - TOP_COLLECTIONS})
              </summary>
              <ul>
                {collections.slice(TOP_COLLECTIONS).map((collection) => (
                  <li key={collection.slug}>
                    <Link
                      href={`/collections/${collection.slug}`}
                      className={styles.chip}
                    >
                      {collection.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </nav>
      )}
      <div
        className={`${styles.products} ${adminView ? styles.adminGrid : ""}`}
      >
        {(data || previousData)?.products.edges.map((product) => (
          <ProductListItem key={product.id} product={product} />
        ))}
      </div>
      <div className={styles.load}>
        {loading && <Loader />}
        {data?.products.hasMore && (
          <Button onClick={loadMore} enableButtonRef={enableButtonRef}>
            More
          </Button>
        )}
      </div>
      {!query.modal && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonld) }}
        />
      )}
    </>
  );
};

const ProductListItem: FC<{ product: Product }> = ({ product }) => {
  const { user } = useUser();
  const { modalHref } = useModal();
  const { addToCart, quantityInCart } = useCart();
  const [isReadMore, setIsReadMore] = useState(false);

  const [selectedImageIndex, setSelectedImageIndex] = useState(
    product.images.findIndex((i) => i.primary) > -1
      ? product.images.findIndex((i) => i.primary)
      : 0
  );

  // Inactive products (seen only by admins) have no public page, so they keep
  // opening in the popup instead of leading to a 404.
  const detailHref = product.isActive
    ? `/products/${product.id}`
    : modalHref("detail", { id: product.id });

  const availableQuantity = product.quantity - quantityInCart(product.id);
  const selectedImage = product.images[selectedImageIndex];

  const addProductToCart = () => addToCart(product);

  return (
    <div
      className={combineClasses(
        styles.product,
        !product.isActive ? styles.inactive : ""
      )}
    >
      <div className={styles.imageContainer}>
        {product.images.length > 1 && (
          <Selectable
            title="Previous image"
            label={`Previous image of ${product.title}`}
            onClick={() =>
              setSelectedImageIndex((prev) =>
                prev - 1 < 0 ? product.images.length - 1 : prev - 1
              )
            }
            className={combineClasses(styles.imageNav, styles.left)}
          >
            <FaChevronLeft aria-hidden="true" />
          </Selectable>
        )}
        {user?.isAdmin && (
          <Link
            title="Edit product"
            aria-label={`Edit ${product.title}`}
            href={modalHref("product-form", { id: product.id })}
            className={styles.editButton}
            scroll={false}
          >
            <FaPen aria-hidden="true" />
          </Link>
        )}
        {selectedImage && (
          <Link
            // href={modalHref("image", {
            //   alt:
            //     selectedImage.title ?? `The selected image of ${product.title}`,
            //   src: selectedImage.url,
            // })}
            href={detailHref}
            scroll={product.isActive}
            // The title link below goes to the same place and names it, so
            // this one is skipped by Tab and screen readers.
            tabIndex={-1}
            aria-hidden="true"
          >
            {product.images.map((image) => (
              <Image
                key={image.id}
                alt=""
                width={600}
                height={600}
                src={optimizeImage(selectedImage.url)}
                className={combineClasses(
                  styles.selectedImage,
                  selectedImage.id === image.id ? "" : styles.hidden
                )}
              />
            ))}
          </Link>
        )}
        {product.images.length > 1 && (
          <Selectable
            title="Next image"
            label={`Next image of ${product.title}`}
            onClick={() => {
              setSelectedImageIndex((prev) =>
                prev + 1 >= product.images.length ? 0 : prev + 1
              );
            }}
            className={combineClasses(styles.imageNav, styles.right)}
          >
            <FaChevronRight aria-hidden="true" />
          </Selectable>
        )}
      </div>
      <Link
        className={styles.titleLink}
        href={detailHref}
        scroll={product.isActive}
      >
        <h2 className={styles.title}>{product.title}</h2>
      </Link>
      <p className={styles.description}>
        {isReadMore ? (
          product.description
        ) : (
          <>
            {substring(product.description)[0]}{" "}
            {substring(product.description)[1] && (
              <Selectable
                onClick={() => setIsReadMore(true)}
                label={`Read more about ${product.title}`}
              >
                Read More
              </Selectable>
            )}
          </>
        )}
      </p>
      <p>{priceToCurrency(product.price)}</p>
      <p>{availableQuantity < 0 ? 0 : availableQuantity} available</p>
      {product.isMadeToOrder && <p>Made to order</p>}
      {(availableQuantity > 0 || product.isMadeToOrder) && (
        <Selectable
          onClick={addProductToCart}
          label={`Add to cart: ${product.title}`}
        >
          Add to cart
        </Selectable>
      )}
    </div>
  );
};

export default ProductList;
