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
    // The first figure is the one the day is judged by, so it has a row to itself.
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {figures.map(([label, cents], index) => (
        <div
          key={label}
          className={`rounded-lg border bg-white p-3 ${index === 0 ? 'col-span-full border-2 border-slate-900' : 'border-slate-300'}`}
        >
          <dt className="font-semibold text-slate-600">{label}</dt>
          <dd className={`font-bold tabular-nums ${index === 0 ? 'text-4xl' : 'text-2xl'}`}>
            {formatAUD(cents)}
          </dd>
        </div>
      ))}
    </dl>
  );
}
