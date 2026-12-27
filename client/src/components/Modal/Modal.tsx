import { useRouter } from "next/router";
import { ReactNode, useEffect, useRef } from "react";
import { FC, KeyboardEvent, MouseEvent } from "react";
import { FaTimes } from "react-icons/fa";
import { useModal } from "../../hooks/useModal";
import { combineClasses } from "../../utils";
import Selectable from "../Selectable";
import styles from "./Modal.module.scss";

interface Props {
  name: string;
  // Accessible name for the dialog.
  label: string;
  wide?: boolean;
  className?: string;
  children?: ReactNode;
}

// The element that had focus before the first dialog opened. Kept at module
// level so that moving from one dialog to another (detail -> image) still
// returns focus to the original opener when the last one closes.
let opener: HTMLElement | null = null;

// Make everything outside the dialog inert (unfocusable, hidden from assistive
// tech). Walks up from the dialog and inerts each ancestor's other children, so
// it works wherever the Modal is rendered. Live regions opt out with
// data-keep-active so status messages are still announced.
const inertOutside = (dialog: HTMLElement) => {
  const inerted: Element[] = [];
  const root = document.getElementById("__next");
  let node: Element | null = dialog;
  while (node && node !== root && node.parentElement) {
    for (const sibling of Array.from(node.parentElement.children)) {
      if (sibling === node || sibling.hasAttribute("data-keep-active"))
        continue;
      sibling.setAttribute("inert", "");
      inerted.push(sibling);
    }
    node = node.parentElement;
  }
  return () => inerted.forEach((el) => el.removeAttribute("inert"));
};

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const Modal: FC<Props> = ({ name, label, children, wide, className = "" }) => {
  const { query } = useRouter();
  const { closeModal } = useModal();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(closeModal);
  closeRef.current = closeModal;
  const isOpen = query.modal === name;

  useEffect(() => {
    if (!isOpen) return;

    document.body.style.setProperty("overflow-y", "hidden");

    // Remember where focus was, move it into the dialog, and hide the page
    // behind it from keyboard and assistive tech.
    const active = document.activeElement as HTMLElement | null;
    if (!opener && active && active !== document.body) opener = active;
    dialogRef.current?.focus();
    const restoreInert = inertOutside(dialogRef.current as HTMLElement);

    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.setProperty("overflow-y", "scroll");

      // Wait a tick: if another dialog took over, it keeps the page inert.
      setTimeout(() => {
        if (document.querySelector('[role="dialog"]')) return;
        restoreInert();
        const target = opener;
        opener = null;
        // A link inside the nav drawer hides again as the drawer closes, so
        // use the menu button instead.
        const inClosingMenu = !!target?.closest("#site-menu");
        if (!inClosingMenu) target?.focus({ preventScroll: true });
        if (!target || inClosingMenu || document.activeElement !== target) {
          // The opener is gone or hidden: fall back to the menu button, then
          // the page content.
          const fallback =
            document.querySelector<HTMLElement>('[aria-controls="site-menu"]') ??
            document.getElementById("main");
          fallback?.focus({ preventScroll: true });
        }
      });
    };
  }, [isOpen]);

  const handleOutsideClick = () => {
    closeModal();
  };

  const handleInsideClick = (event: MouseEvent) => {
    event.stopPropagation();
  };

  // Keep Tab inside the dialog.
  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const items = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)
    ).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) {
      event.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  if (!isOpen) return null;

  return (
    <div className={styles.background} onMouseDown={handleOutsideClick}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onMouseDown={handleInsideClick}
        onKeyDown={handleKeyDown}
        className={combineClasses(styles.foreground, wide ? styles.wide : "")}
      >
        <div
          className={combineClasses(styles.container, wide ? styles.wide : "")}
        >
          <Selectable
            onClick={closeModal}
            className={styles.close}
            label="Close dialog"
          >
            <FaTimes aria-hidden="true" />
          </Selectable>
          <div className={className}>{children}</div>
        </div>
      </div>
    </div>
  );
};

export default Modal;
