import { type AdminDailySalesResponse, formatAUD } from '@pos/core';

import { formatStoreTime } from '../../ui/format-time';
import { CAPTION, CELL, FIGURE, HEAD, TABLE } from '../styles';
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
    <div className={TABLE}>
      <table className="w-full">
        <caption className={CAPTION}>Returns on this day</caption>
        <thead>
          <tr>
            {COLUMNS.map((name) => (
              <th key={name} scope="col" className={`${HEAD} ${name === 'Amount' ? FIGURE : ''}`}>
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
              <td className={`${CELL} ${FIGURE}`}>{formatAUD(row.refundCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
