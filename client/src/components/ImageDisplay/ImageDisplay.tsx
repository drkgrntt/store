import { useRouter } from "next/router";
import { FC } from "react";
import Image from "next/image";
import styles from "./ImageDisplay.module.scss";
import { FaExternalLinkAlt } from "react-icons/fa";
import Link from "next/link";
import { optimizeImage } from '../../utils/optimizeImage'

interface Props {}

const ImageDisplay: FC<Props> = () => {
  const { query } = useRouter();

  return (
    <div className={styles.container}>
      <Link
        target="_blank"
        rel="noreferrer"
        href={query.src as string}
        aria-label="Open full-size image in a new tab"
      >
        <FaExternalLinkAlt className={styles.icon} aria-hidden="true" />
      </Link>
      <Image
        src={optimizeImage(query.src as string)}
        alt={query.alt as string}
        height={600}
        width={1200}
        className={styles.image}
      />
    </div>
  );
};

export default ImageDisplay;
