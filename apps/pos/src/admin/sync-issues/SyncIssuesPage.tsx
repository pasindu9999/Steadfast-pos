import { Button } from '../../ui/Button';
import { formatStoreDateTime } from '../../ui/format-time';
import { CHIP_AMBER, CHIP_RED, EMPTY } from '../../ui/styles';
import { useAdminSession } from '../context';
import { QueryState } from '../QueryState';
import { CELL, HEAD, PAGE_TITLE, TABLE } from '../styles';
import { useAdminQuery } from '../use-admin-query';
import { issueReason, issueType } from './issue-text';

const COLUMNS = ['Till', 'Received', 'Type', 'Number', 'Status', 'Why'];

export function SyncIssuesPage() {
  const timeZone = useAdminSession((state) => state.signedIn?.session.store.timezone ?? 'UTC');
  const { data, error, reload } = useAdminQuery('sync-issues', (api) => api.syncIssues());

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <h2 className={PAGE_TITLE}>Sync issues</h2>
        <Button className="ml-auto" onClick={reload}>
          Refresh
        </Button>
      </div>
      <p>
        Events from the tills that the server is holding or has refused. A refused event changed
        nothing on the server, though the till has already served the customer.
      </p>
      {data === null || error !== null ? (
        <QueryState error={error} onRetry={reload} />
      ) : data.issues.length === 0 ? (
        <p className={EMPTY}>No sync issues.</p>
      ) : (
        <>
          {data.total > data.issues.length && (
            <p>{`Showing the newest ${data.issues.length} of ${data.total}.`}</p>
          )}
          <div className={TABLE}>
            <table className="w-full">
              <thead>
                <tr>
                  {COLUMNS.map((name) => (
                    <th key={name} scope="col" className={HEAD}>
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.issues.map((issue) => (
                  <tr key={issue.eventId}>
                    <td className={CELL}>{issue.terminalCode}</td>
                    <td className={CELL}>{formatStoreDateTime(issue.receivedAt, timeZone)}</td>
                    <td className={CELL}>{issueType(issue.type)}</td>
                    <td className={CELL}>{issue.documentNo ?? `Event ${issue.seq}`}</td>
                    <td className={CELL}>
                      <span className={issue.status === 'parked' ? CHIP_AMBER : CHIP_RED}>
                        {issue.status === 'parked' ? 'Waiting' : 'Rejected'}
                      </span>
                    </td>
                    <td className={CELL}>
                      {issueReason(issue)}
                      {issue.errorCode && <span className="block text-sm">{issue.errorCode}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
