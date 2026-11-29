import { formatAUD } from '@pos/core';
import { useLiveQuery } from 'dexie-react-hooks';

import { useReprint } from '../print/use-reprint';
import { Button } from '../ui/Button';
import { useRegister, useServices } from '../ui/context';
import { formatStoreDateTime } from '../ui/format-time';
import { CHIP_RED, ERROR_TEXT, LOADING, PANEL, WARNING } from '../ui/styles';
import { loadReturnable, type SaleRef } from './load-returnable';
import { ReturnForm } from './ReturnForm';
import { ReturnLineItem } from './ReturnLineItem';
import { SaleReturns } from './SaleReturns';
import { VoidSaleButton } from './VoidSaleButton';

interface SaleSummaryProps {
  saleRef: SaleRef;
  onClose: () => void;
}

/** The sale that was found, and what can still come back from it. */
export function SaleSummary({ saleRef, onClose }: SaleSummaryProps) {
  const { database } = useServices();
  const { store } = useRegister();
  const reprint = useReprint();
  const sale = useLiveQuery(() => loadReturnable(database, saleRef), [database, saleRef]);

  if (sale === undefined) return <p className={LOADING}>Loading sale…</p>;
  if (sale === null) {
    return (
      <p role="alert" className={ERROR_TEXT}>
        That sale is not on this terminal.
      </p>
    );
  }

  const { saleId, receiptNo, occurredAt, tender, totalCents, onRecord, status, lines } = sale;
  const voided = status === 'voided';
  const allBack = lines.every((line) => line.returnedQty === line.soldQty);

  return (
    <section aria-label={`Sale ${receiptNo}`} className={`${PANEL} space-y-3 p-4`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="text-xl font-bold">{receiptNo}</h3>
        {occurredAt !== null && <p>{formatStoreDateTime(occurredAt, store.timezone)}</p>}
        {tender !== null && totalCents !== null && (
          <p>
            Paid by {tender}: {formatAUD(totalCents)}
          </p>
        )}
        {voided && <p className={`${CHIP_RED} text-2xl`}>VOIDED</p>}
      </div>
      {!onRecord && (
        <p className="rounded-md border-2 border-blue-800 bg-blue-50 p-2 font-semibold text-blue-900">
          Sold on another terminal. These details come from the receipt code.
        </p>
      )}
      {allBack && (
        <p className={`${WARNING} p-2 font-semibold`}>Everything on this sale has been returned.</p>
      )}
      {voided || allBack ? (
        <ul className="divide-y divide-slate-300 border-y-2 border-slate-300">
          {lines.map((line) => (
            <ReturnLineItem key={line.lineNo} line={line} />
          ))}
        </ul>
      ) : (
        // Another sale starts with a clean form.
        <ReturnForm key={saleId} sale={sale} />
      )}
      <div className="flex flex-wrap items-start gap-2 border-t border-slate-300 pt-3">
        <SaleReturns saleId={saleId} />
        {/* A sale known only from its code is not stored, so there is nothing to print. */}
        {onRecord && <Button onClick={() => reprint('receipt', saleId)}>Reprint receipt</Button>}
        {!voided && <VoidSaleButton saleId={saleId} />}
        <Button className="ml-auto" onClick={onClose}>
          Close
        </Button>
      </div>
    </section>
  );
}
