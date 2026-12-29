import { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import PageHead from "../PageHead";
import { priceToCurrency } from "../../utils";
import { optimizeImage } from "../../utils/optimizeImage";
import {
  breadcrumbJsonLd,
  SITE_NAME,
  TAGLINE,
  toHttps,
  trimDescription,
} from "../../utils/seo";
import styles from "./CollectionPage.module.scss";

export interface CollectionCard {
  id: string;
  title: string;
  price: number;
  image: string | null;
  alt: string;
  inStock: boolean;
  madeToOrder: boolean;
  // Can be bought now: in stock or made to order.
  available: boolean;
}

interface Props {
  name: string;
  slug: string;
  products: CollectionCard[];
  related: { slug: string; name: string; overlap: number }[];
}

// products and related default to empty because Apollo's server-side walk
// (getDataFromTree) renders the page once without the props from
// getServerSideProps; without defaults that walk logged a TypeError on every
// request. The real render always receives both.
const CollectionPage: FC<Props> = ({
  name,
  slug,
  products = [],
  related = [],
}) => {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const url = `${appUrl}/collections/${slug}`;

  const prices = products.map((p) => p.price);
  const priceRange =
    Math.min(...prices) === Math.max(...prices)
      ? `all ${priceToCurrency(prices[0])}`
      : `${priceToCurrency(Math.min(...prices))} to ${priceToCurrency(
          Math.max(...prices)
        )}`;
  const availableCount = products.filter((p) => p.available).length;
  const summary = `${products.length} pieces, ${priceRange}`;

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${name} | ${SITE_NAME}`,
    url,
    numberOfItems: products.length,
    itemListElement: products.map((product, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${appUrl}/products/${product.id}`,
      name: product.title,
    })),
  };
  const breadcrumbs = breadcrumbJsonLd([
    { name: "Shop", url: `${appUrl}/` },
    { name, url },
  ]);

  return (
    <>
      <PageHead
        title={`${name} | ${SITE_NAME}`}
        description={trimDescription(
          `${name} from ${SITE_NAME}: ${summary}. ${TAGLINE}.`
        )}
        image={toHttps(products.find((p) => p.image)?.image)}
        url={url}
        type="website"
      />
      <div className={styles.container}>
        <nav aria-label="Breadcrumb" className={styles.breadcrumbs}>
          <ol>
            <li>
              <Link href="/">Shop</Link>
            </li>
            <li aria-current="page">{name}</li>
          </ol>
        </nav>
        <header className={styles.intro}>
          <h1>{name}</h1>
          <p className={styles.summary}>{summary}</p>
          <p className={styles.lead}>
            {availableCount} of {products.length} available now. {TAGLINE}.
          </p>
        </header>
        <ul className={styles.products}>
          {products.map((product, i) => (
            <li key={product.id}>
              <Link
                href={`/products/${product.id}`}
                className={`${styles.product} ${
                  product.available ? "" : styles.soldOut
                }`}
              >
                <div className={styles.imageWrap}>
                  {product.image && (
                    <Image
                      src={optimizeImage(product.image)}
                      alt={product.alt}
                      width={600}
                      height={600}
                      sizes="(min-width: 37.5rem) 15rem, 45vw"
                      priority={i < 4}
                      className={styles.image}
                    />
                  )}
                  <div className={styles.badges}>
                    {!product.available && (
                      <span className={styles.badge}>Sold out</span>
                    )}
                    {product.madeToOrder && (
                      <span className={styles.badge}>Made to order</span>
                    )}
                  </div>
                </div>
                <h2 className={styles.title}>{product.title}</h2>
                <p className={styles.price}>{priceToCurrency(product.price)}</p>
              </Link>
            </li>
          ))}
        </ul>
        {!!related.length && (
          <section className={styles.related} aria-labelledby="more">
            <h2 id="more">More collections</h2>
            <ul>
              {related.map((collection) => (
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
          </section>
        )}
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonld) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs) }}
      />
    </>
  );
};

export default CollectionPage;
