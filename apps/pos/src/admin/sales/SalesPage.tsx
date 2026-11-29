import { useState } from 'react';

import { Button } from '../../ui/Button';
import { formatCalendarDate } from '../../ui/format-time';
import { EMPTY } from '../../ui/styles';
import { QueryState } from '../QueryState';
import { INPUT, PAGE_TITLE } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { ReturnsTable } from './ReturnsTable';
import { SalesTable } from './SalesTable';
import { SalesTotals } from './SalesTotals';

export function SalesPage() {
  // Empty for the store's today, which only the server needs to work out.
  const [date, setDate] = useState('');
  const { data, error, reload } = useAdminQuery(`sales:${date}`, (api) => api.dailySales(date));

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-4">
        <h2 className={`${PAGE_TITLE} flex min-h-12 items-center`}>Sales</h2>
        <label className="ml-auto block font-semibold">
          Day
          <input
            type="date"
            value={date || (data?.date ?? '')}
            onChange={(event) => setDate(event.target.value)}
            className={INPUT}
          />
        </label>
        <Button onClick={reload}>Refresh</Button>
      </div>
      {data === null || error !== null ? (
        <QueryState error={error} onRetry={reload} />
      ) : (
        <>
          <h3 className="text-xl font-bold">{formatCalendarDate(data.date)}</h3>
          <p>
            Only what the tills have synced is counted, by the time each sale or return was made (
            {data.timezone}).
          </p>
          <SalesTotals totals={data.totals} />
          {data.sales.length === 0 ? (
            <p className={EMPTY}>No sales on this day.</p>
          ) : (
            <SalesTable sales={data.sales} timeZone={data.timezone} />
          )}
          {data.returns.length > 0 && (
            <ReturnsTable returns={data.returns} timeZone={data.timezone} />
          )}
        </>
      )}
    </section>
  );
}
