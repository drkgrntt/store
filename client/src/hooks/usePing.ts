import { gql, useMutation } from "@apollo/client";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { usePrevious } from "./usePrevious";

const PING = gql`
  mutation Ping($path: String!, $referrer: String) {
    ping(path: $path, referrer: $referrer)
  }
`;

// Module-level, so it resets on a real page load but survives route changes.
let sentFirstPing = false;

export const usePing = () => {
  const { asPath } = useRouter();
  const previous = usePrevious(asPath);
  const [ping] = useMutation(PING);

  useEffect(() => {
    if (asPath === previous) return;
    // Only the first ping of a page load knows how the visitor arrived; the
    // server keeps just the referrer's host. Later in-app navigations send
    // nothing, so they aren't miscounted as new arrivals.
    const first = !sentFirstPing;
    sentFirstPing = true;
    ping({
      variables: { path: asPath, referrer: first ? document.referrer : null },
    });
  }, [asPath, previous]);
};
