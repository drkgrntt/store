import { FC } from "react";
import Image from "next/image";
import Link from "next/link";
import PageHead from "../PageHead";
import { priceToCurrency } from "../../utils";
import { optimizeImage } from "../../utils/optimizeImage";
import { SITE_NAME, toHttps } from "../../utils/seo";
import styles from "./CollectionPage.module.scss";

export interface CollectionCard {
  id: string;
  title: string;
  price: number;
  image: string | null;
  alt: string;
}

interface Props {
  name: string;
  slug: string;
  products: CollectionCard[];
}

const CollectionPage: FC<Props> = ({ name, slug, products }) => {
  const url = `${process.env.NEXT_PUBLIC_APP_URL}/collections/${slug}`;

  const jsonld = {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: `${name} | ${SITE_NAME}`,
    url,
    numberOfItems: products.length.toString(),
    itemListElement: products.map((product, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `${process.env.NEXT_PUBLIC_APP_URL}/products/${product.id}`,
      name: product.title,
    })),
  };

  return (
    <>
      <PageHead
        title={`${name} | ${SITE_NAME}`}
        description={`${name} from ${SITE_NAME}: small-batch, colorful and quirky earrings (and a few things in between). ${products.length} available now.`}
        image={toHttps(products.find((p) => p.image)?.image)}
        url={url}
      />
      <div className={styles.container}>
        <div className={styles.intro}>
          <h2>{name}</h2>
          <p>
            <Link href="/">See everything in the shop</Link>
          </p>
        </div>
        <div className={styles.products}>
          {products.map((product, i) => (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className={styles.product}
            >
              {product.image && (
                <Image
                  src={optimizeImage(product.image)}
                  alt={product.alt}
                  width={600}
                  height={600}
                  priority={i < 4}
                  className={styles.image}
                />
              )}
              <h3 className={styles.title}>{product.title}</h3>
              <p>{priceToCurrency(product.price)}</p>
            </Link>
          ))}
        </div>
      </div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonld) }}
      />
    </>
  );
};

export default CollectionPage;
