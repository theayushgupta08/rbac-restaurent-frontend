import { METHOD_LABEL, money, percent } from "@/lib/format";
import type { ReceiptIssuer, TableSession } from "@/lib/types";

/** A bill, on screen and on paper. Same dish at the same price is one line. */
export function Receipt({ session, issuer }: { session: TableSession; issuer: ReceiptIssuer }) {
  const { bill, currencyCode: currency, payment } = session;
  const lines = new Map<string, { name: string; quantity: number; amount: number }>();
  for (const order of session.orders) {
    if (order.status === "CANCELLED" || order.status === "REJECTED") continue;
    for (const item of order.items) {
      const key = `${item.itemNameSnapshot}|${item.unitPriceMinorSnapshot}`;
      const line = lines.get(key) ?? { name: item.itemNameSnapshot, quantity: 0, amount: 0 };
      line.quantity += item.quantity;
      line.amount += item.lineSubtotalMinor;
      lines.set(key, line);
    }
  }
  const inclusive = session.taxPricingMode === "INCLUSIVE";
  const date = new Date(session.closedAt ?? session.openedAt);

  return (
    <article className="mx-auto max-w-sm text-ink tabular-nums">
      <header className="text-center">
        <p className="display text-2xl">{issuer.name}</p>
        {issuer.address && <p className="mt-1 text-muted">{issuer.address}</p>}
        {issuer.phone && <p className="text-muted">{issuer.phone}</p>}
        {issuer.taxId && (
          <p className="text-muted">
            {currency === "INR" ? "GSTIN" : "Tax ID"} {issuer.taxId}
          </p>
        )}
      </header>
      <div className="mt-4 flex justify-between border-y border-line py-2">
        <span>
          {session.table.name}
          {session.billNumber !== null && ` · Bill ${session.billNumber}`}
        </span>
        <span>{date.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
      </div>
      <table className="mt-2 w-full">
        <thead className="sr-only">
          <tr>
            <th>Quantity</th>
            <th>Dish</th>
            <th>Amount</th>
          </tr>
        </thead>
        <tbody>
          {[...lines].map(([key, line]) => (
            <tr key={key} className="align-top">
              <td className="w-8 py-1 font-semibold">{line.quantity}</td>
              <td className="py-1">{line.name}</td>
              <td className="py-1 text-right">{money(line.amount, currency, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-2 space-y-1 border-t border-line pt-2">
        <Line label={inclusive ? "Net amount" : "Subtotal"} value={money(bill.subtotalMinor, currency, true)} />
        {bill.taxByRate.map((tax) => (
          <Line
            key={tax.rateBps}
            label={`${currency === "INR" ? "GST" : "Tax"} ${percent(tax.rateBps)}`}
            value={money(tax.amountMinor, currency, true)}
          />
        ))}
        <div className="flex justify-between pt-1 text-xl font-bold">
          <dt>Total</dt>
          <dd>{money(bill.totalMinor, currency, true)}</dd>
        </div>
        {payment && (
          <Line
            label="Paid"
            value={`${METHOD_LABEL[payment.method]}${payment.reference ? ` · ${payment.reference}` : ""}`}
          />
        )}
      </dl>
    </article>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-muted">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
