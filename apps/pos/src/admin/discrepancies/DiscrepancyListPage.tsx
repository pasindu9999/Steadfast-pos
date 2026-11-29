/** Stock that went below zero, waiting to be counted (ARCH §5.2). */
import type { AdminDiscrepancy, ResolveDiscrepancyRequest } from '@pos/core';
import { useState } from 'react';

import { variantDisplayName } from '../../catalog/display-name';
import { ApiRequestError } from '../../sync/api-client';
import { Button } from '../../ui/Button';
import { EMPTY, WARNING } from '../../ui/styles';
import { adminMessage } from '../admin-message';
import { useAdminCall, useAdminSession } from '../context';
import { Message, type Notice } from '../Message';
import { QueryState } from '../QueryState';
import { PAGE_TITLE } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { DiscrepancyItem } from './DiscrepancyItem';

/** After these the list shown is out of date. */
const STALE_CODES = new Set(['STOCK_CHANGED', 'ALREADY_RESOLVED']);

const signed = (delta: number) => (delta > 0 ? `+${delta}` : String(delta));

export function DiscrepancyListPage() {
  const call = useAdminCall();
  const timeZone = useAdminSession((state) => state.signedIn?.session.store.timezone ?? 'UTC');
  const { data, error, reload } = useAdminQuery('discrepancies', (api) => api.discrepancies());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(item: AdminDiscrepancy, request: ResolveDiscrepancyRequest) {
    setBusy(true);
    setNotice(null);
    try {
      const { onHand, adjustment } = await call((api) => api.resolveDiscrepancy(item.id, request));
      const name = variantDisplayName(item.productName, item.color, item.size);
      const change =
        adjustment === 0 ? 'no adjustment needed' : `adjusted by ${signed(adjustment)}`;
      setNotice({
        kind: 'done',
        text: `Saved: ${name} is now ${onHand} (${change}). Tills get it at their next sync.`,
      });
      reload();
    } catch (reason) {
      setNotice({ kind: 'problem', text: adminMessage(reason) });
      if (reason instanceof ApiRequestError && STALE_CODES.has(reason.code ?? '')) reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className={PAGE_TITLE}>Count needed</h2>
        <Button className="ml-auto" onClick={reload}>
          Refresh
        </Button>
      </div>
      <p className={`${WARNING} p-3`}>
        Before counting, press “Sync now” on both tills, so every sale is in. Then count what is on
        the shelf.
      </p>
      <Message notice={notice} />
      {data === null || error !== null ? (
        <QueryState error={error} onRetry={reload} />
      ) : data.discrepancies.length === 0 ? (
        <p className={EMPTY}>Nothing to count.</p>
      ) : (
        data.discrepancies.map((item) => (
          <DiscrepancyItem
            key={item.id}
            item={item}
            timeZone={timeZone}
            busy={busy}
            onProblem={(text) => setNotice({ kind: 'problem', text })}
            onSave={(request) => void save(item, request)}
          />
        ))
      )}
    </section>
  );
}
