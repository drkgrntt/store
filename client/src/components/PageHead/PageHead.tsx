import Head from "next/head";
import { FC } from "react";
import { combineClasses } from "../../utils";
import { SITE_NAME } from "../../utils/seo";

interface Props {
  title?: string;
  titleContent?: string;
  image?: string;
  url?: string;
  description?: string;
  keywords?: string;
  type?: "website" | "product";
  children?: any;
}

const PageHead: FC<Props> = (props) => {
  const {
    title = "",
    titleContent = "",
    image = "",
    url = "",
    description = "",
    keywords = "",
    type,
    children,
  } = props;

  const titleTags = () => {
    if (title) {
      return (
        <>
          <title>{combineClasses(title, titleContent)}</title>
          <meta key="title" name="title" content={`${title}${titleContent}`} />
          <meta
            key="og-title"
            property="og:title"
            content={`${title}${titleContent}`}
          />
          <meta
            key="og-site-name"
            property="og:site_name"
            content={SITE_NAME}
          />
          <meta key="twitter-title" property="twitter:title" content={title} />
        </>
      );
    }
  };

  const descriptionTags = () => {
    if (description) {
      return (
        <>
          <meta
            key="twitter-description"
            property="twitter:description"
            content={description}
          />
          <meta key="description" name="description" content={description} />
          <meta
            key="og-description"
            property="og:description"
            content={description}
          />
        </>
      );
    }
  };

  const imageTags = () => {
    if (image) {
      return (
        <>
          <meta key="og-image" property="og:image" content={image} />
          <meta key="twitter-card" name="twitter:card" content="summary_large_image" />
          <meta key="twitter-image" name="twitter:image" content={image} />
          <meta
            key="og-image-type"
            property="og:image:type"
            content="image/jpeg"
          />
        </>
      );
    }
  };

  // og:url is the page's address, and the canonical link says the same to
  // search engines. It used to be set to the image's address by mistake.
  const urlTags = () => {
    if (url) {
      return (
        <>
          <meta key="og-url" property="og:url" content={url} />
          <link key="canonical" rel="canonical" href={url} />
        </>
      );
    }
  };

  const keywordsTags = () => {
    if (keywords) {
      return (
        <>
          <meta key="keywords" name="keywords" content={keywords} />
        </>
      );
    }
  };

  return (
    <Head>
      {type && <meta key="og-type" property="og:type" content={type} />}
      {titleTags()}

      {descriptionTags()}

      {imageTags()}

      {urlTags()}

      {keywordsTags()}

      {children}
    </Head>
  );
};

export default PageHead;
