import { gql, useQuery } from "@apollo/client";
import { useRouter } from "next/router";
import { FC, useEffect, useState } from "react";
import { Product, ProductImage } from "../../types/Product";
import Error from "next/error";
import Loader from "../Loader";
import styles from "./ProductDetail.module.scss";
import Image from "next/image";
import Selectable from "../Selectable";
import { getMobileOperatingSystem, priceToCurrency } from "../../utils";
import { useModal } from "../../hooks/useModal";
import { useCart } from "../../providers/cart";
import Button from "../Button";
import Link from "next/link";
import PageHead from "../PageHead";
import { FaShareAlt } from "react-icons/fa";
import { useNotification } from "../../providers/notification";
import { optimizeImage } from '../../utils/optimizeImage'
import {
  availability,
  breadcrumbJsonLd,
  imageAlt,
  isBuyable,
  SITE_NAME,
  TAGLINE,
  toHttps,
  trimDescription,
} from '../../utils/seo';

interface Props {
  // The product's own page (/products/<id>) rather than the popup: real links,
  // breadcrumbs, tags and a single h1.
  standalone?: boolean;
  // Standalone only: this product's tags that have a collection page.
  collections?: { slug: string; name: string }[];
}

const PRODUCT = gql`
  query Product($id: String!) {
    product(id: $id) {
      id
      title
      description
      price
      quantity
      isMadeToOrder
      relatedProducts {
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
      categories {
        id
        name
      }
      images {
        id
        url
        title
        description
        primary
      }
    }
  }
`;

const ProductDetail: FC<Props> = ({ standalone = false, collections = [] }) => {
  const { openModal, modalHref } = useModal();
  const { addToCart, quantityInCart } = useCart();
  const { query, asPath } = useRouter();
  const { createToastNotification } = useNotification();

  const { data: { product } = {}, loading } = useQuery<{ product: Product }>(
    PRODUCT,
    {
      variables: { id: query.id },
      skip: !query.id,
    }
  );

  const [selectedImage, setSelectedImage] = useState<ProductImage>();

  useEffect(() => {
    if (!product) return;
    const image =
      product.images.find((image) => image.primary) ?? product.images[0];
    setSelectedImage(image);
  }, [product]);

  if (loading) return <Loader />;
  if (!product) return <Error title="Not found" statusCode={404} />;

  const availableQuantity = product.quantity - quantityInCart(product.id);

  const productUrl = `${process.env.NEXT_PUBLIC_APP_URL}/products/${product.id}`;
  const primaryImage =
    product.images.find((image) => image.primary) ?? product.images[0];
  // Primary photo first.
  const sortedImages = primaryImage
    ? [primaryImage, ...product.images.filter((i) => i !== primaryImage)]
    : [];
  const buyable = isBuyable(product);
  const description =
    trimDescription(product.description ?? "") ||
    `${product.title} from ${SITE_NAME}. ${TAGLINE}.`;

  const jsonld = {
    "@context": "http://schema.org",
    "@type": "Product",
    brand: {
      "@type": "Brand",
      name: "Midwest Daisy Collective",
    },
    sku: product.id,
    description: product.description?.trim() || undefined,
    url: productUrl,
    name: product.title,
    image: sortedImages.map((image) => toHttps(image.url)),
    itemCondition: "https://schema.org/NewCondition",
    offers: [
      {
        "@type": "Offer",
        price: (product.price / 100).toFixed(2),
        priceCurrency: "USD",
        itemCondition: "http://schema.org/NewCondition",
        url: productUrl,
        sku: product.id,
        availability: availability(product),
      },
    ],
  };

  const share = () => {
    if (!!window.navigator.canShare && getMobileOperatingSystem()) {
      navigator.share({
        title: "Midwest Daisy",
        text: product.title,
        url: window.location.href,
      });
    } else {
      window.navigator.clipboard.writeText(window.location.href);
      createToastNotification({
        title: "Sharable link copied to clipboard!",
        body: window.location.href,
      });
    }
  };

  if (standalone) {
    const crumbs = [
      { name: "Shop", url: `${process.env.NEXT_PUBLIC_APP_URL}/` },
      ...collections.slice(0, 1).map((c) => ({
        name: c.name,
        url: `${process.env.NEXT_PUBLIC_APP_URL}/collections/${c.slug}`,
      })),
      { name: product.title, url: productUrl },
    ];
    const related = product.relatedProducts.filter((p) => p.isActive !== false);
    const mainImage = selectedImage ?? primaryImage;

    return (
      <>
        <PageHead
          title={`${product.title} | Midwest Daisy Collective`}
          image={toHttps(primaryImage?.url)}
          url={productUrl}
          type="product"
          description={description}
          keywords={`${product.categories.map(({ name }) => name).join(" ")} ${
            product.title
          }`}
        />
        <div className={styles.page}>
          <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
            <ol>
              <li>
                <Link href="/">Shop</Link>
              </li>
              {collections.slice(0, 1).map((c) => (
                <li key={c.slug}>
                  <Link href={`/collections/${c.slug}`}>{c.name}</Link>
                </li>
              ))}
              <li aria-current="page">{product.title}</li>
            </ol>
          </nav>
          <div className={styles.pageGrid}>
            <div className={styles.gallery}>
              {mainImage && (
                <Image
                  src={optimizeImage(mainImage.url)}
                  alt={imageAlt(
                    product.title,
                    mainImage,
                    product.images.indexOf(mainImage)
                  )}
                  width={800}
                  height={800}
                  sizes="(min-width: 60rem) 45vw, 92vw"
                  priority
                  className={styles.mainImage}
                />
              )}
              {product.images.length > 1 && (
                <ul className={styles.thumbs}>
                  {product.images.map((image, i) => (
                    <li key={`sel-${image.id}`}>
                      <button
                        type="button"
                        onClick={() => setSelectedImage(image)}
                        aria-label={`Show photo ${i + 1} of ${
                          product.images.length
                        }`}
                        aria-pressed={image === mainImage}
                        className={styles.thumb}
                      >
                        <Image
                          src={optimizeImage(image.url)}
                          alt=""
                          width={120}
                          height={120}
                          sizes="6rem"
                          className={styles.thumbImage}
                        />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className={styles.details}>
              <h1 className={styles.pageTitle}>{product.title}</h1>
              <div className={styles.buyBox}>
                <p className={styles.bigPrice}>
                  {priceToCurrency(product.price)}
                </p>
                <p
                  className={`${styles.stock} ${
                    buyable ? styles.inStock : styles.outOfStock
                  }`}
                >
                  {availableQuantity > 0
                    ? `In stock (${availableQuantity} available)`
                    : product.isMadeToOrder
                    ? "Made to order"
                    : "Sold out"}
                </p>
                {product.isMadeToOrder && availableQuantity > 0 && (
                  <p className={styles.stock}>Made to order</p>
                )}
                <div className={styles.pageActions}>
                  {buyable && (
                    <Button onClick={() => addToCart(product)}>
                      Add to Cart
                    </Button>
                  )}
                  <Button onClick={() => openModal("checkout")}>Checkout</Button>
                  <Selectable
                    onClick={share}
                    className={styles.pageShare}
                    label="Share this piece"
                  >
                    <FaShareAlt aria-hidden="true" />
                  </Selectable>
                </div>
              </div>
              {product.description?.trim() && (
                <p className={styles.description}>{product.description}</p>
              )}
              {!!collections.length && (
                <ul className={styles.tags} aria-label="Collections">
                  {collections.map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/collections/${c.slug}`}
                        className={styles.tag}
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
          {!!related.length && (
            <section aria-labelledby="related" className={styles.relatedSection}>
              <h2 id="related">You might also like</h2>
              <ul className={styles.relatedCards}>
                {related.map((rp) => {
                  const image =
                    rp.images.find((i) => i.primary) ?? rp.images[0];
                  return (
                    <li key={`rp-${rp.id}`}>
                      <Link
                        href={`/products/${rp.id}`}
                        className={styles.relatedCard}
                      >
                        {image && (
                          <Image
                            src={optimizeImage(image.url)}
                            alt={imageAlt(rp.title, image)}
                            width={400}
                            height={400}
                            sizes="(min-width: 60rem) 15rem, 45vw"
                            className={styles.relatedCardImage}
                          />
                        )}
                        <h3>{rp.title}</h3>
                        <p>{priceToCurrency(rp.price)}</p>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonld) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbJsonLd(crumbs)),
          }}
        />
      </>
    );
  }

  return (
    <>
      <PageHead
        title={`${product.title} | Midwest Daisy Collective`}
        image={primaryImage?.url}
        url={productUrl}
        type={standalone ? "product" : undefined}
        description={standalone ? description : product.description}
        keywords={`${product.categories.map(({ name }) => name).join(" ")} ${
          product.title
        }`}
      />
      <div className={styles.container}>
        <div className={styles.images}>
          <Selectable
            onClick={share}
            className={styles.share}
            label="Share this piece"
          >
            <FaShareAlt aria-hidden="true" />
          </Selectable>
          {selectedImage && (
            <Link
              href={modalHref("image", {
                alt:
                  selectedImage.title ??
                  `The selected image of ${product.title}`,
                src: selectedImage.url,
                prev: asPath,
              })}
              scroll={false}
            >
              <Image
                src={optimizeImage(selectedImage.url)}
                alt={imageAlt(
                  product.title,
                  selectedImage,
                  product.images.indexOf(selectedImage)
                )}
                height={500}
                width={500}
                className={styles.selectedImage}
              />
            </Link>
          )}
          <div className={styles.otherImages}>
            {product.images.map((image, i) => (
              <Selectable
                key={`sel-${image.id}`}
                onClick={() => setSelectedImage(image)}
              >
                <Image
                  src={optimizeImage(image.url)}
                  alt={imageAlt(product.title, image, i)}
                  height={100}
                  width={100}
                  className={styles.otherImage}
                />
              </Selectable>
            ))}
          </div>
        </div>
        <div className={styles.info}>
          <h2 className={styles.title}>{product.title}</h2>
          <div className={styles.priceAndQuantity}>
            <p>{availableQuantity < 0 ? 0 : availableQuantity} available</p>
            {product.isMadeToOrder && <p>Made to order</p>}
            <p>{priceToCurrency(product.price)}</p>
          </div>
          <p className={styles.description}>{product.description}</p>

          <div className={styles.actions}>
            {(availableQuantity > 0 || product.isMadeToOrder) && (
              <Button onClick={() => addToCart(product)}>Add to Cart</Button>
            )}
            <Button onClick={() => openModal("checkout")}>Checkout</Button>
          </div>
        </div>
      </div>
      {!!product.relatedProducts.length && (
        <div>
          <h3>You might also like</h3>
          <div className={styles.relatedProducts}>
            {product.relatedProducts.map((relatedProduct, i) => {
              return (
                <Link
                  title={relatedProduct.title}
                  key={`rp-${relatedProduct.id}`}
                  href={modalHref("detail", {
                    id: relatedProduct.id,
                  })}
                  scroll={false}
                  className={styles.relatedProductLink}
                >
                  <Image
                    width={100}
                    height={100}
                    className={styles.relatedProductImage}
                    src={optimizeImage(
                      (
                        relatedProduct.images.find((image) => image.primary) ??
                        relatedProduct.images[0]
                      )?.url
                    )}
                    alt={relatedProduct.title}
                  />
                </Link>
              );
            })}
          </div>
        </div>
      )}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonld) }}
      />
    </>
  );
};

export default ProductDetail;
