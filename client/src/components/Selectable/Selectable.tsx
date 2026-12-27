import { FC, FocusEvent, MouseEvent, ReactNode } from "react";
import { combineClasses } from "../../utils";
import styles from "./Selectable.module.scss";

interface Props {
  className?: string;
  onClick?: (event: MouseEvent<HTMLButtonElement>) => void;
  onFocus?: (event: FocusEvent<HTMLButtonElement>) => void;
  onBlur?: (event: FocusEvent<HTMLButtonElement>) => void;
  children?: ReactNode;
  title?: string;
  // Accessible name, for icon-only controls or text that needs more context.
  label?: string;
}

// A text-style button. It is a real <button> (not a "#" link) because it does
// something on this page rather than going somewhere.
const Selectable: FC<Props> = ({
  children,
  className = "",
  onClick = () => null,
  onFocus = () => null,
  onBlur = () => null,
  title,
  label,
}) => {
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    onClick(event);
  };

  return (
    <button
      type="button"
      onBlur={onBlur}
      onFocus={onFocus}
      onClick={handleClick}
      className={combineClasses(styles.selectable, className)}
      title={title}
      aria-label={label}
    >
      {children}
    </button>
  );
};

export default Selectable;
