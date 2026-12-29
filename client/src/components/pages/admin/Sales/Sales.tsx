import { gql, useQuery } from "@apollo/client";
import Link from "next/link";
import { FC, useMemo, useState } from "react";
import AdminFrame from "../../../AdminFrame";
import styles from "./Sales.module.scss";

const SALES_SUMMARY = gql`
  query SalesSummary($from: String!, $to: String!) {
    salesSummary(from: $from, to: $to) {
      monthly {
        month
        orders
        productSales
        shipping
      }
      topProducts {
        productId
        title
        units
        productSales
      }
      sources {
        source
        visits
        visitors
      }
      funnel {
        productViews
        cartOpens
        checkoutOpens
        orders
      }
    }
  }
`;

interface Summary {
  monthly: {
    month: string;
    orders: number;
    productSales: number;
    shipping: number;
  }[];
  topProducts: {
    productId: string;
    title: string;
    units: number;
    productSales: number;
  }[];
  sources: { source: string; visits: number; visitors: number }[];
  funnel: {
    productViews: number;
    cartOpens: number;
    checkoutOpens: number;
    orders: number;
  };
}

const RANGES = [
  { label: "Last 3 months", months: 3 },
  { label: "Last 12 months", months: 12 },
  { label: "Last 24 months", months: 24 },
];

const money = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

const isoDay = (d: Date) => d.toISOString().slice(0, 10);

// "2026-12" -> "Dec 2026". Built from parts so the browser's time zone can't
// shift it into the previous month.
const monthLabel = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const percent = (part: number, whole: number) =>
  whole > 0 ? `${Math.round((part / whole) * 100)}%` : "–";

const Sales: FC = () => {
  const [months, setMonths] = useState(12);

  const { from, to } = useMemo(() => {
    const end = new Date();
    const start = new Date(end);
    start.setUTCMonth(start.getUTCMonth() - months);
    return { from: isoDay(start), to: isoDay(end) };
  }, [months]);

  const { data, loading, error } = useQuery<{ salesSummary: Summary }>(
    SALES_SUMMARY,
    { variables: { from, to }, fetchPolicy: "cache-and-network" }
  );
  const summary = data?.salesSummary;

  const maxMonth = Math.max(1, ...(summary?.monthly.map((m) => m.productSales) ?? []));
  const totals = summary?.monthly.reduce(
    (t, m) => ({
      orders: t.orders + m.orders,
      productSales: t.productSales + m.productSales,
      shipping: t.shipping + m.shipping,
    }),
    { orders: 0, productSales: 0, shipping: 0 }
  );

  const funnelSteps = summary
    ? [
        { label: "Looked at a product", value: summary.funnel.productViews },
        { label: "Opened the cart", value: summary.funnel.cartOpens },
        { label: "Started checkout", value: summary.funnel.checkoutOpens },
        { label: "Placed an order", value: summary.funnel.orders },
      ]
    : [];

  return (
    <AdminFrame>
      <div className={styles.sales}>
        <p>
          <Link href="/admin">← Admin</Link>
        </p>
        <h3 className={styles.title}>Sales</h3>

        <label className={styles.range}>
          Show{" "}
          <select
            value={months}
            onChange={(e) => setMonths(Number(e.target.value))}
          >
            {RANGES.map((r) => (
              <option key={r.months} value={r.months}>
                {r.label}
              </option>
            ))}
          </select>
        </label>

        {error && <p role="alert">Couldn&apos;t load sales: {error.message}</p>}
        {loading && !summary && <p>Loading…</p>}

        {summary && totals && (
          <>
            <section aria-labelledby="sales-by-month">
              <h4 id="sales-by-month">By month</h4>
              <p className={styles.totals}>
                {totals.orders} orders · {money(totals.productSales)} in
                products · {money(totals.shipping)} shipping
              </p>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Month</th>
                    <th className={styles.num}>Orders</th>
                    <th className={styles.num}>Products</th>
                    <th className={styles.num}>Shipping</th>
                    <th aria-hidden="true" />
                  </tr>
                </thead>
                <tbody>
                  {summary.monthly.map((m) => (
                    <tr key={m.month}>
                      <td>{monthLabel(m.month)}</td>
                      <td className={styles.num}>{m.orders}</td>
                      <td className={styles.num}>{money(m.productSales)}</td>
                      <td className={styles.num}>{money(m.shipping)}</td>
                      <td className={styles.barCell} aria-hidden="true">
                        <span
                          className={styles.bar}
                          style={{ width: `${(m.productSales / maxMonth) * 100}%` }}
                        />
                      </td>
                    </tr>
                  ))}
                  {summary.monthly.length === 0 && (
                    <tr>
                      <td colSpan={5}>No orders in this range.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="sales-top">
              <h4 id="sales-top">Best sellers</h4>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Product</th>
                    <th className={styles.num}>Sold</th>
                    <th className={styles.num}>Sales</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.topProducts.map((p) => (
                    <tr key={p.productId}>
                      <td>
                        <Link href={`/products/${p.productId}`}>{p.title}</Link>
                      </td>
                      <td className={styles.num}>{p.units}</td>
                      <td className={styles.num}>{money(p.productSales)}</td>
                    </tr>
                  ))}
                  {summary.topProducts.length === 0 && (
                    <tr>
                      <td colSpan={3}>No sales in this range.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="sales-funnel">
              <h4 id="sales-funnel">From browsing to buying</h4>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Step</th>
                    <th className={styles.num}>People</th>
                    <th className={styles.num}>Of previous step</th>
                  </tr>
                </thead>
                <tbody>
                  {funnelSteps.map((s, i) => (
                    <tr key={s.label}>
                      <td>{s.label}</td>
                      <td className={styles.num}>{s.value}</td>
                      <td className={styles.num}>
                        {i === 0 ? "" : percent(s.value, funnelSteps[i - 1].value)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="sales-sources">
              <h4 id="sales-sources">Where visitors come from</h4>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Source</th>
                    <th className={styles.num}>Visits</th>
                    <th className={styles.num}>Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.sources.map((s) => (
                    <tr key={s.source}>
                      <td>{s.source}</td>
                      <td className={styles.num}>{s.visits}</td>
                      <td className={styles.num}>{s.visitors}</td>
                    </tr>
                  ))}
                  {summary.sources.length === 0 && (
                    <tr>
                      <td colSpan={3}>No visits recorded in this range.</td>
                    </tr>
                  )}
                </tbody>
              </table>
              <p className={styles.note}>
                Sources are only recorded from the day this launched, so
                earlier visits don&apos;t appear here. &quot;direct&quot; means no
                referring site.
              </p>
            </section>

            <p className={styles.note}>
              Bots and any device an admin has used (signed in or not) are filtered out, and visitors are approximate (one person on
              two devices counts twice). Sales are products only: shipping is
              shown apart, tax is left out, and refunds made in Stripe aren&apos;t
              subtracted.
            </p>
          </>
        )}
      </div>
    </AdminFrame>
  );
};

export default Sales;
