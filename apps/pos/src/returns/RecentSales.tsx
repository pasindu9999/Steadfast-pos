import { formatAUD } from '@pos/core';
import { useLiveQuery } from 'dexie-react-hooks';

import { useReprint } from '../print/use-reprint';
import { Button } from '../ui/Button';
import { useRegister, useServices } from '../ui/context';
import { formatStoreDateTime } from '../ui/format-time';
import { CHIP_AMBER, CHIP_RED, EMPTY, LOADING } from '../ui/styles';
import { listRecentSales, type RecentSale } from './recent-sales';

const RETURNED: Record<RecentSale['returned'], string | null> = {
  none: null,
  part: 'Part returned',
  all: 'Returned',
};

export function RecentSales({ onPick }: { onPick: (saleId: string) => void }) {
  const { database } = useServices();
  const { store } = useRegister();
  const reprint = useReprint();
  const sales = useLiveQuery(() => listRecentSales(database), [database]);

  return (
    <section aria-label="Recent sales" className="space-y-2">
      <h3 className="text-xl font-bold">Recent sales on this terminal</h3>
      {sales === undefined && <p className={LOADING}>Loading sales…</p>}
      {sales?.length === 0 && <p className={EMPTY}>No sales on this terminal yet.</p>}
      <ul className="space-y-2">
        {sales?.map((sale) => (
          <li key={sale.saleId} className="flex gap-2">
            <Button
              className="flex flex-1 flex-wrap items-center gap-x-4 text-left"
              onClick={() => onPick(sale.saleId)}
            >
              {/* Widths of their own, so the columns line up from row to row. */}
              <span className="w-40 tabular-nums">{sale.receiptNo}</span>
              <span className="w-44 font-normal">
                {formatStoreDateTime(sale.occurredAt, store.timezone)}
              </span>
              {sale.method !== null && <span className="w-10 font-normal">{sale.method}</span>}
              {sale.voided && <span className={CHIP_RED}>Voided</span>}
              {RETURNED[sale.returned] !== null && (
                <span className={CHIP_AMBER}>{RETURNED[sale.returned]}</span>
              )}
              <span className="ml-auto text-lg tabular-nums">{formatAUD(sale.totalCents)}</span>
            </Button>
            <Button
              aria-label={`Reprint ${sale.receiptNo}`}
              onClick={() => reprint('receipt', sale.saleId)}
            >
              Reprint
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
