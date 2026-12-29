import { gql, useMutation } from "@apollo/client";
import Link from "next/link";
import { useRouter } from "next/router";
import { FC, FormEvent, useRef } from "react";
import { useForm } from "../../hooks/useForm";
import { useModal } from "../../hooks/useModal";
import { useUser } from "../../hooks/useUser";
import { useNotification } from "../../providers/notification";
import { User } from "../../types/User";
import Button, { ClickStateRef } from "../Button";
import Input from "../Input";
import styles from "./GuestCheckoutForm.module.scss";

const GUEST_CHECKOUT = gql`
  mutation GuestCheckout($email: String!) {
    guestCheckout(email: $email) {
      id
      email
      isAdmin
      createdAt
      updatedAt
      tokens {
        id
        value
        userId
        createdAt
        updatedAt
      }
    }
  }
`;

const INITIAL_STATE = {
  email: "",
};

/**
 * Checkout without a password: the shopper gives an email and carries on with
 * the normal checkout. The server makes a passwordless account behind the
 * scenes (see `guestCheckout` in go-server), so cart, address and order all
 * work as for any user. An email that already has an account is refused, and
 * the error tells the shopper to log in.
 */
const GuestCheckoutForm: FC = () => {
  const formState = useForm(INITIAL_STATE);
  const [guestCheckout] = useMutation<{ guestCheckout: User }>(GUEST_CHECKOUT);
  const { refetch } = useUser();
  const { asPath } = useRouter();
  const { modalHref } = useModal();
  const { createErrorNotification } = useNotification();
  const enableButtonRef = useRef<ClickStateRef>();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formState.validate()) {
      enableButtonRef.current?.();
      return;
    }

    guestCheckout({
      variables: { email: formState.values.email },
      onError(error) {
        createErrorNotification({
          title: "Checkout error",
          body: error.message,
        });
        enableButtonRef.current?.();
      },
      async onCompleted() {
        // Once `me` returns the new user, Checkout swaps this form for the
        // address and payment form, and Cart moves the saved cart across.
        await refetch();
        enableButtonRef.current?.();
      },
    });
  };

  return (
    <form
      noValidate
      onSubmit={handleSubmit}
      className={styles.form}
      ref={formState.formRef}
    >
      <h3>Check out as a guest</h3>
      <p className={styles.note}>
        No account needed. We use your email for your order confirmation and
        shipping updates.
      </p>
      <Input
        required
        id="guest-email"
        label="Email"
        name="email"
        type="email"
        autoComplete="email"
        formState={formState}
      />
      <Button
        type="submit"
        disabled={!formState.isValid}
        enableButtonRef={enableButtonRef}
      >
        Continue as guest
      </Button>
      <p className={styles.alternatives}>
        <span>Prefer an account?</span>
        <Link href={modalHref("login", { next: asPath })}>
          Log in or sign up
        </Link>
      </p>
    </form>
  );
};

export default GuestCheckoutForm;
