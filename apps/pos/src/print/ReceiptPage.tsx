import { formatAUD } from '@pos/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useLocation, useNavigate, useParams } from 'react-router';

import { Button } from '../ui/Button';
import { useServices } from '../ui/context';
import { LOADING } from '../ui/styles';
import { AutoPrintToggle } from './AutoPrintToggle';
import { loadReceipt } from './load-receipt';
import { Receipt } from './Receipt';
import { useReceiptPrinting } from './use-receipt-printing';
import { isReprint } from './use-reprint';

export function ReceiptPage() {
  const { id = '' } = useParams();
  const { database } = useServices();
  const navigate = useNavigate();
  const receipt = useLiveQuery(() => loadReceipt(database, id), [database, id]);
  const reprint = isReprint(useLocation().state);
  const { primary, ready, onReady, print } = useReceiptPrinting(id);

  if (receipt === undefined) return <p className={LOADING}>Loading receipt…</p>;

  const voided = receipt?.sale.status === 'voided';
  // No change to give for a void, nor a second time for an old receipt.
  const change = voided || reprint ? null : receipt?.payment.changeCents;
  const title = reprint ? 'Receipt' : voided ? 'Sale voided' : 'Sale complete';
  return (
    // In landscape the slip stands beside the change and the buttons, which stay in view.
    <div className="mx-auto grid max-w-md gap-4 py-2 wide:max-w-4xl wide:grid-cols-[minmax(0,1fr)_22rem] wide:items-start">
      <div className="space-y-3 wide:sticky wide:top-4">
        <h2 className="text-2xl font-bold">{receipt ? title : 'Receipt not found'}</h2>
        {change != null && (
          <p className="rounded-lg border-2 border-slate-900 bg-white p-4 text-2xl font-bold">
            Change{' '}
            <span data-testid="change-due" className="block text-7xl leading-none tabular-nums">
              {formatAUD(change)}
            </span>
          </p>
        )}
        <Button
          ref={primary}
          autoFocus
          variant="primary"
          className="min-h-20 w-full text-2xl"
          onClick={() => void navigate(reprint ? '/returns' : '/')}
        >
          {reprint ? 'Back to Returns' : 'New sale'}
        </Button>
        {receipt && (
          <>
            <Button className="w-full" disabled={!ready} onClick={print}>
              Print
            </Button>
            <AutoPrintToggle />
          </>
        )}
      </div>
      {receipt && (
        <div className="py-4">
          <Receipt receipt={receipt} onReady={onReady} />
        </div>
      )}
    </div>
  );
}
