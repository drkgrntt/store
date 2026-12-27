import {
  createContext,
  FC,
  ReactNode,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Notification from "../components/Notification";

export interface NotificationArguments {
  title: string;
  body?: string;
  icon?: string;
}

export interface ToastNotification {
  title: string;
  body?: string;
  icon?: string;
  type: "toast" | "error";
}

type NotificationContext = {
  createBrowserNotification: (
    notificationArguments: NotificationArguments
  ) => void;
  createToastNotification: (
    notificationArguments: NotificationArguments
  ) => void;
  createErrorNotification: (
    notificationArguments: NotificationArguments
  ) => void;
  // Screen-reader-only status message (no visual toast), e.g. "Added to cart".
  announce: (message: string) => void;
};

export const notificationContext = createContext<NotificationContext>({
  createBrowserNotification: () => {},
  createToastNotification: () => {},
  createErrorNotification: () => {},
  announce: () => {},
});

interface Props {
  children?: ReactNode;
}

const NotificationProvider: FC<Props> = ({ children }) => {
  const [announcement, setAnnouncement] = useState("");
  const announceCount = useRef(0);
  const notificationPermissionRef = useRef<NotificationPermission>();
  const [notifications, setNotifications] = useState<
    (ToastNotification | undefined)[]
  >([]);

  useEffect(() => {
    const timeout = setTimeout(
      () => {
        if (!notifications.length) return;
        setNotifications((prev) => {
          const [, ...newState] = prev;
          return newState;
        });
      },
      notifications[0] ? 4000 : 100
    );
    return () => clearTimeout(timeout);
  }, [notifications]);

  // useEffect(() => {
  //   if (!("Notification" in window)) return;
  //   window.Notification.requestPermission().then(
  //     (result: NotificationPermission) => {
  //       notificationPermissionRef.current = result;
  //     }
  //   );
  // }, []);

  const createBrowserNotification = ({
    title,
    body,
    icon,
  }: NotificationArguments) => {
    if (notificationPermissionRef.current !== "granted") return;

    new window.Notification(title, {
      body,
      icon,
    });
  };

  const createToastNotification = ({
    title,
    body,
    icon,
  }: NotificationArguments) => {
    const notification: ToastNotification = {
      title,
      body,
      icon,
      type: "toast",
    };
    setNotifications((prev) => [...prev, undefined, notification]);
  };

  const createErrorNotification = ({
    title,
    body,
    icon,
  }: NotificationArguments) => {
    const notification: ToastNotification = {
      title,
      body,
      icon,
      type: "error",
    };
    setNotifications((prev) => [...prev, undefined, notification]);
  };

  // Same text twice in a row would not be re-announced, so alternate a
  // trailing space.
  const announce = (message: string) => {
    announceCount.current += 1;
    setAnnouncement(message + (announceCount.current % 2 ? "" : "\u00a0"));
  };

  const current = notifications[0];

  return (
    <notificationContext.Provider
      value={{
        createBrowserNotification,
        createToastNotification,
        createErrorNotification,
        announce,
      }}
    >
      {/* Live regions are always mounted so changes inside them are announced. */}
      <div role="status" aria-live="polite" aria-atomic="true" data-keep-active>
        {current?.type === "toast" && <Notification notification={current} />}
      </div>
      <div role="alert" aria-atomic="true" data-keep-active>
        {current?.type === "error" && <Notification notification={current} />}
      </div>
      <div
        role="status"
        aria-live="polite"
        className="sr-only"
        data-keep-active
      >
        {announcement}
      </div>
      {children}
    </notificationContext.Provider>
  );
};

export const useNotification = () => useContext(notificationContext);

export default NotificationProvider;
