import { type AdminDailySalesResponse, formatAUD } from '@pos/core';

import { formatStoreTime } from '../../ui/format-time';
import { CELL } from '../styles';
import { methodNames } from './method-names';

const COLUMNS = ['Time', 'Return', 'Original receipt', 'Till', 'Refunded by', 'Amount'];

export function ReturnsTable({
  returns,
  timeZone,
}: {
  returns: AdminDailySalesResponse['returns'];
  timeZone: string;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <caption className="text-left text-lg font-bold">Returns on this day</caption>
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
          {returns.map((row) => (
            <tr key={row.id}>
              <td className={CELL}>{formatStoreTime(row.occurredAt, timeZone)}</td>
              <td className={CELL}>{row.returnNo}</td>
              <td className={CELL}>{row.receiptNo}</td>
              <td className={CELL}>{row.terminalCode}</td>
              <td className={CELL}>{methodNames(row.methods)}</td>
              <td className={CELL}>{formatAUD(row.refundCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
