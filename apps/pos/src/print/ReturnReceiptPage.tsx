import { formatAUD } from '@pos/core';
import { useLiveQuery } from 'dexie-react-hooks';
import { useLocation, useNavigate, useParams } from 'react-router';

import { Button } from '../ui/Button';
import { useServices } from '../ui/context';
import { LOADING } from '../ui/styles';
import { loadReturnReceipt } from './load-return-receipt';
import { ReturnReceipt } from './ReturnReceipt';
import { useReceiptPrinting } from './use-receipt-printing';
import { isReprint } from './use-reprint';

export function ReturnReceiptPage() {
  const { id = '' } = useParams();
  const { database } = useServices();
  const navigate = useNavigate();
  const receipt = useLiveQuery(() => loadReturnReceipt(database, id), [database, id]);
  const reprint = isReprint(useLocation().state);
  const { primary, ready, onReady, print } = useReceiptPrinting(id);

  if (receipt === undefined) return <p className={LOADING}>Loading receipt…</p>;

  // An old return's money has already been handed back.
  const refund = reprint ? undefined : receipt?.returned.refunds[0];
  const title = reprint ? 'Return receipt' : 'Return complete';
  return (
    // In landscape the slip stands beside the refund and the buttons, which stay in view.
    <div className="mx-auto grid max-w-md gap-4 py-2 wide:max-w-4xl wide:grid-cols-[minmax(0,1fr)_22rem] wide:items-start">
      <div className="space-y-3 wide:sticky wide:top-4">
        <h2 className="text-2xl font-bold">{receipt ? title : 'Return not found'}</h2>
        {refund && (
          <p className="rounded-lg border-2 border-slate-900 bg-white p-4 text-2xl font-bold">
            {refund.method === 'cash' ? 'Hand back ' : 'Refunded to card '}
            <span data-testid="refund-due" className="block text-7xl leading-none tabular-nums">
              {formatAUD(refund.amountCents)}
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
          {reprint ? 'Back to Returns' : 'Done'}
        </Button>
        {receipt && (
          <Button className="w-full" disabled={!ready} onClick={print}>
            Print
          </Button>
        )}
      </div>
      {receipt && (
        <div className="py-4">
          <ReturnReceipt receipt={receipt} onReady={onReady} />
        </div>
      )}
    </div>
  );
}
