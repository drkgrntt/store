import { FC } from "react";
import Image from "next/image";
import { ToastNotification } from "../../providers/notification";
import styles from "./Notification.module.scss";
import { combineClasses } from "../../utils";
import { optimizeImage } from '../../utils/optimizeImage'

interface Props {
  notification?: ToastNotification;
}

const Notification: FC<Props> = ({ notification }) => {
  if (!notification) return null;
  // The live region lives in the provider so it exists before the message.
  return (
    <div
      className={combineClasses(
        styles.wrapper,
        notification.type === "toast" ? styles.toast : styles.error
      )}
    >
      {notification?.icon && (
        <Image
          className={styles.image}
          src={optimizeImage(notification.icon)}
          alt=""
          height={100}
          width={100}
        />
      )}
      <div className={styles.text}>
        <p className={styles.title}>{notification.title}</p>
        <p className={styles.body}>{notification.body}</p>
      </div>
    </div>
  );
};

export default Notification;
