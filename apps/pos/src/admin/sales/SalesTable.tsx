import { type AdminDailySalesResponse, formatAUD } from '@pos/core';

import { formatStoreTime } from '../../ui/format-time';
import { CELL } from '../styles';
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
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="text-left text-lg font-bold">Sales on this day</caption>
        <thead>
          <tr>
            {COLUMNS.map((name) => (
              <th key={name} scope="col" className={CELL}>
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
              <td className={CELL}>{formatAUD(sale.totalCents)}</td>
              <td className={CELL}>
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
