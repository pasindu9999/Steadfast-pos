import { type AdminDailySalesResponse, formatAUD } from '@pos/core';

export function SalesTotals({ totals }: { totals: AdminDailySalesResponse['totals'] }) {
  const figures = [
    ['Net sales', totals.netCents],
    [`Sales (${totals.saleCount})`, totals.salesCents],
    ['GST in sales', totals.taxCents],
    ['Paid in cash', totals.cashCents],
    ['Paid by card', totals.cardCents],
    [`Voided (${totals.voidCount})`, totals.voidedCents],
    [`Refunds (${totals.returnCount})`, totals.refundCents],
    ['Refunded in cash', totals.cashRefundCents],
    ['Refunded to card', totals.cardRefundCents],
  ] as const;

  return (
    <dl className="grid max-w-md grid-cols-[1fr_auto] gap-x-6 gap-y-1">
      {figures.map(([label, cents]) => (
        <div
          key={label}
          className="col-span-2 grid grid-cols-subgrid border-b border-slate-300 py-1"
        >
          <dt className="font-semibold">{label}</dt>
          <dd className="text-right">{formatAUD(cents)}</dd>
        </div>
      ))}
    </dl>
  );
}
