import { type AdminDailySalesResponse, formatAUD } from '@pos/core';

import { formatStoreTime } from '../../ui/format-time';
import { CAPTION, CELL, FIGURE, HEAD, TABLE } from '../styles';
import { methodNames } from './method-names';

const COLUMNS = ['Time', 'Receipt', 'Till', 'Paid by', 'Total', 'Notes'];

/** What the server noticed about a sale it accepted (ARCH §5.4). */
const FLAG_NAMES: Readonly<Record<string, string>> = {
  total_mismatch: 'Totals don’t add up',
  price_drift: 'Price differs from the catalogue',
  clock_skew: 'Till clock is ahead',
  unknown_staff: 'Unknown staff member',
};

export function SalesTable({
  sales,
  timeZone,
}: {
  sales: AdminDailySalesResponse['sales'];
  timeZone: string;
}) {
  return (
    <div className={TABLE}>
      <table className="w-full">
        <caption className={CAPTION}>Sales on this day</caption>
        <thead>
          <tr>
            {COLUMNS.map((name) => (
              <th key={name} scope="col" className={`${HEAD} ${name === 'Total' ? FIGURE : ''}`}>
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sales.map((sale) => (
            <tr key={sale.id}>
              <td className={CELL}>{formatStoreTime(sale.occurredAt, timeZone)}</td>
              <td className={CELL}>{sale.receiptNo}</td>
              <td className={CELL}>{sale.terminalCode}</td>
              <td className={CELL}>{methodNames(sale.methods)}</td>
              <td className={`${CELL} ${FIGURE}`}>{formatAUD(sale.totalCents)}</td>
              <td className={`${CELL} font-semibold text-amber-900`}>
                {[
                  ...(sale.status === 'voided' ? ['Voided'] : []),
                  ...sale.flags.map((flag) => FLAG_NAMES[flag] ?? flag),
                ].join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
