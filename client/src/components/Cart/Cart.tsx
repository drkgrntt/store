import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { FC, MouseEvent, useEffect } from "react";
import { useModal } from "../../hooks/useModal";
import { useUser } from "../../hooks/useUser";
import { useCart } from "../../providers/cart";
import { priceToCurrency, range } from "../../utils";
import Button from "../Button";
import Selectable from "../Selectable";
import styles from "./Cart.module.scss";
import { optimizeImage } from '../../utils/optimizeImage'
import Input from "../Input";

interface Props {
  isCheckout?: boolean;
}

const Cart: FC<Props> = ({ isCheckout }) => {
  const {
    cart,
    removeFromCart,
    subTotal,
    shipping,
    tax,
    totalCost,
    uCart,
    lsCart,
    clearLsCart,
    clearUCart,
    addLsCartToUCart,
    totalQuantity,
    isLocalDelivery,
    setIsLocalDelivery,
  } = useCart();
  const { user } = useUser();
  const { openModal, modalHref } = useModal();
  const { asPath } = useRouter();

  useEffect(() => {
    if (user && lsCart.length && !uCart.length) {
      addLsCartToUCart().then(() => clearLsCart());
    }
  }, [user, lsCart.length, uCart.length]);

  return (
    <div>
      {user && !!lsCart.length && (
        <details className={styles.item}>
          <summary>
            Your cart is different from what it was before logging in. Would you
            like to correct that?
          </summary>
          <div className={styles.options}>
            <Button
              onClick={async () => {
                await addLsCartToUCart();
                clearLsCart();
              }}
            >
              Combine carts
            </Button>
            <Button
              onClick={async () => {
                await clearUCart();
                await addLsCartToUCart();
                clearLsCart();
              }}
            >
              Use the other cart
            </Button>
            <Button onClick={clearLsCart}>Use this cart</Button>
          </div>
          <div className={styles.cartCompare}>
            <div>
              <h3>This cart</h3>
              <ul>
                {uCart.map((item) => (
                  <li key={item.id}>
                    {item.product.title} x{item.count}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3>The other cart</h3>
              <ul>
                {lsCart.map((item) => (
                  <li key={item.id}>
                    {item.product.title} x{item.count}
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <hr />
        </details>
      )}
      {!isCheckout && <h2>Cart</h2>}
      <ul className={styles.items}>
        {cart.map((item) => {
          const handleItemClick = (event: MouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            removeFromCart(item.product);
          };

          return (
            <li key={item.id} className={styles.row}>
              <details open={!isCheckout}>
                <summary>
                  {item.product.title} - x{item.count} -{" "}
                  {priceToCurrency(item.product.price * item.count)}
                </summary>

                {item.product.images.map((image) => {
                  return (
                    <Link
                      href={modalHref("image", {
                        alt:
                          image.title ??
                          `The selected image of ${item.product.title}`,
                        src: image.url,
                        prev: asPath,
                      })}
                      scroll={false}
                      key={image.url}
                    >
                      <Image
                        height={120}
                        width={120}
                        src={optimizeImage(image.url)}
                        alt={image.title ?? item.product.title}
                        className={styles.image}
                      />
                    </Link>
                  );
                })}
                <ul>
                  {range(item.count).map((i) => (
                    <li key={i}>+ {priceToCurrency(item.product.price)}</li>
                  ))}
                </ul>
              </details>
              {/* Outside <summary>: a button can't be nested inside one. */}
              <Selectable
                onClick={handleItemClick}
                label={`Remove one ${item.product.title}`}
              >
                Remove one
              </Selectable>
            </li>
          );
        })}
      </ul>
      <div className={styles.items}>
        <ul>
          <li>Subtotal: {priceToCurrency(subTotal)}</li>
          <li>
            Shipping: {priceToCurrency(shipping)} (flat)
            <br />
            {/* The label wraps the box so the whole row is one click target
                (at least 24px tall, WCAG 2.5.8) while the box stays small. */}
            <label className={styles.localDelivery} htmlFor="local-delivery">
              <input
                type="checkbox"
                onChange={(e) => setIsLocalDelivery(e.target.checked)}
                checked={isLocalDelivery}
                id="local-delivery"
              />
              Local Delivery
            </label>
          </li>
          <li>Tax: {priceToCurrency(tax)}</li>
        </ul>
        <p role="status">Total: {priceToCurrency(totalCost)}</p>
      </div>
      {!isCheckout && !!totalQuantity && (
        <Button onClick={() => openModal("checkout")}>Checkout</Button>
      )}
    </div>
  );
};

export default Cart;
