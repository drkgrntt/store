import { gql, useMutation } from "@apollo/client";
import Link from "next/link";
import { useRouter } from "next/router";
import { FC, FocusEvent, ReactNode, useEffect, useRef, useState } from "react";
import { useUser } from "../../../hooks/useUser";
import { combineClasses } from "../../../utils";
import {
  FaUser,
  FaStore,
  FaArrowCircleRight,
  FaPenNib,
  FaShoppingCart,
  FaPlus,
  FaChartLine,
  FaCogs,
  FaAddressCard,
  FaQuestion,
  FaEnvelope,
} from "react-icons/fa";
import styles from "./NavMenu.module.scss";
import { UrlObject } from "url";
import { useModal } from "../../../hooks/useModal";
import Selectable from "../../Selectable";
import { useCart } from "../../../providers/cart";

interface Props {}

const LOGOUT = gql`
  mutation Logout {
    logout
  }
`;

const NavLink: FC<{
  href: string | UrlObject;
  onClick: () => void;
  scroll?: boolean;
  children?: ReactNode;
}> = ({ children, href, onClick, scroll = true }) => {
  const { pathname } = useRouter();
  const isActive = pathname === href;

  return (
    <Link
      scroll={scroll}
      href={href}
      onClick={onClick}
      aria-current={isActive ? "page" : undefined}
      className={combineClasses(styles.link, isActive ? styles.active : "")}
    >
      {children}
    </Link>
  );
};

const NavMenu: FC<Props> = () => {
  const { refetch, user } = useUser();
  const [logout] = useMutation(LOGOUT);
  const [open, setOpen] = useState(false);
  const { modalHref } = useModal();
  const { totalQuantity } = useCart();

  const [isTop, setIsTop] = useState(true);

  useEffect(() => {
    const cb = () => {
      const bodyRect = document.body.getBoundingClientRect();
      const isOutOfView = bodyRect.top <= -250;

      if (isOutOfView && isTop) {
        setIsTop(false);
      } else if (!isOutOfView && !isTop) {
        setIsTop(true);
      }
    };

    document.addEventListener("scroll", cb);
    return () => document.removeEventListener("scroll", cb);
  }, [isTop]);

  const toggleRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  const closeMenu = () => setOpen(false);
  const toggleMenu = () => setOpen((prev) => !prev);

  // Escape closes the menu and puts focus back on the button that opened it.
  useEffect(() => {
    if (!open) return;
    const cb = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", cb);
    return () => document.removeEventListener("keydown", cb);
  }, [open]);

  // Tabbing out of the menu (not onto its button) closes it.
  const handleNavBlur = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (next && (navRef.current?.contains(next) || toggleRef.current === next))
      return;
    setOpen(false);
  };

  const handleLogout = () => {
    closeMenu();
    logout({
      onCompleted() {
        refetch();
      },
    });
  };

  return (
    <nav aria-label="Main">
      <div
        className={combineClasses(styles.topBar, isTop ? "" : styles.gone)}
        aria-hidden="true"
      />
      <div className={styles.cartWrapper}>
        <Link
          href={modalHref("cart")}
          className={styles.cartLink}
          scroll={false}
          aria-label={`Cart, ${totalQuantity} ${
            totalQuantity === 1 ? "item" : "items"
          }`}
        >
          <FaShoppingCart aria-hidden="true" /> ({totalQuantity})
        </Link>
      </div>

      <button
        ref={toggleRef}
        type="button"
        onClick={toggleMenu}
        aria-expanded={open}
        aria-controls="site-menu"
        aria-label="Menu"
        className={combineClasses(
          styles.toggleButtonBorder,
          open ? styles.open : ""
        )}
      >
        <span className={styles.toggleButton}>
          <span />
        </span>
      </button>

      <div
        id="site-menu"
        ref={navRef}
        onBlur={handleNavBlur}
        className={combineClasses(styles.nav, open ? styles.navOpen : "")}
      >
        <NavLink
          onClick={closeMenu}
          href="/"
        >
          <FaStore aria-hidden="true" /> Shop
        </NavLink>
        <NavLink
          onClick={closeMenu}
          href={modalHref("cart")}
          scroll={false}
        >
          <FaShoppingCart aria-hidden="true" /> Cart
        </NavLink>
        <NavLink
          onClick={closeMenu}
          href={modalHref("about")}
          scroll={false}
        >
          <FaAddressCard aria-hidden="true" /> About the Maker
        </NavLink>
        <NavLink
          onClick={closeMenu}
          href={modalHref("faq")}
          scroll={false}
        >
          <FaQuestion aria-hidden="true" /> FAQ
        </NavLink>
        <NavLink
          onClick={closeMenu}
          href={modalHref("contact")}
          scroll={false}
        >
          <FaEnvelope aria-hidden="true" /> Contact
        </NavLink>
        {user ? (
          <>
            <NavLink
              onClick={closeMenu}
              href="/profile"
            >
              <FaUser aria-hidden="true" /> Profile
            </NavLink>
            {user.isAdmin && (
              <>
                <hr className={styles.line} />
                <NavLink
                  onClick={closeMenu}
                  href={modalHref("product-form")}
                  scroll={false}
                >
                  <FaPlus aria-hidden="true" /> Add Product
                </NavLink>{" "}
                <NavLink
                  onClick={closeMenu}
                  href="/admin"
                >
                  <FaCogs aria-hidden="true" /> Admin
                </NavLink>
                <NavLink
                  onClick={closeMenu}
                  href="/admin/sales"
                >
                  <FaChartLine aria-hidden="true" /> Sales
                </NavLink>
              </>
            )}
          </>
        ) : (
          <NavLink
            onClick={closeMenu}
            href={modalHref("login")}
            scroll={false}
          >
            <FaPenNib aria-hidden="true" />
            Login / Sign Up
          </NavLink>
        )}
        <div className={styles.footer}>
          {user && (
            <>
              <p className={styles.userInfo}>Logged in as {user.email}</p>
              <Selectable
                onClick={() => handleLogout()}
                className={styles.footerItem}
              >
                <FaArrowCircleRight aria-hidden="true" /> Logout
              </Selectable>
            </>
          )}
        </div>
      </div>

      <div
        className={combineClasses(styles.outside, open ? styles.outsideOpen : "")}
        onClick={closeMenu}
        aria-hidden="true"
      />
    </nav>
  );
};

export default NavMenu;
