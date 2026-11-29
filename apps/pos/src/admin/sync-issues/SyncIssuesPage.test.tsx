// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { fakeAdminServer, syncIssueFixture } from '../../test/fake-admin-server';
import { renderAdmin } from '../../test/render-admin';
import { issueReason, issueType } from './issue-text';

const ROUTE = 'GET /admin/sync/issues';
const open = (server = fakeAdminServer()) => {
  const view = renderAdmin(server, { route: '/admin/sync-issues' });
  return { ...view, server };
};

describe('sync issues', () => {
  it('shows each event with its code, in the store’s time', async () => {
    open();

    const row = (await screen.findByText('R-S01-T1-000003')).closest('tr')!;
    expect(row.textContent).toContain('T1');
    expect(row.textContent).toContain('Return');
    expect(row.textContent).toContain('Rejected');
    expect(row.textContent).toContain('OVER_RETURN');
    expect(row.textContent).toMatch(/More was returned/);
    // 01:05 UTC is 12:05 in Sydney.
    expect(within(row).getByText(/12:05/)).toBeTruthy();
  });

  it('explains a waiting return, and a number that couldn’t be read', async () => {
    open(
      fakeAdminServer({
        [ROUTE]: {
          body: {
            issues: [syncIssueFixture({ status: 'parked', errorCode: null, documentNo: null })],
            total: 1,
          },
        },
      }),
    );

    const row = (await screen.findByText('Waiting')).closest('tr')!;
    expect(row.textContent).toMatch(/other till has synced/);
    expect(row.textContent).toContain('Event 4');
  });

  it('says how many there are when not all are listed', async () => {
    open(fakeAdminServer({ [ROUTE]: { body: { issues: [syncIssueFixture()], total: 205 } } }));

    expect(await screen.findByText('Showing the newest 1 of 205.')).toBeTruthy();
  });

  it('says when there are none, and looks again on request', async () => {
    const server = fakeAdminServer({ [ROUTE]: { body: { issues: [], total: 0 } } });
    const { user } = open(server);
    expect(await screen.findByText('No sync issues.')).toBeTruthy();
    server.routes[ROUTE] = { body: { issues: [syncIssueFixture()], total: 1 } };

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect(await screen.findByText('R-S01-T1-000003')).toBeTruthy();
  });
});

describe('issue wording', () => {
  it.each([
    'TERMINAL_MISMATCH',
    'UNSUPPORTED_EVENT',
    'INVALID_PAYLOAD',
    'STORE_MISMATCH',
    'RECEIPT_MISMATCH',
    'DUPLICATE_RECEIPT',
    'DUPLICATE_ID',
    'UNKNOWN_VARIANT',
    'UNKNOWN_SALE',
    'SALE_NOT_VOIDABLE',
    'SALE_VOIDED',
    'UNKNOWN_SALE_LINE',
    'OVER_RETURN',
  ])('explains %s', (errorCode) => {
    const reason = issueReason(syncIssueFixture({ errorCode }));

    expect(reason).not.toBe(issueReason(syncIssueFixture({ errorCode: 'SOMETHING_NEW' })));
  });

  it('names an unknown type as it came', () => {
    expect(issueType('SALE_COMPLETED')).toBe('Sale');
    expect(issueType('SALE_VOIDED')).toBe('Void');
    expect(issueType('GIFT_CARD_SOLD')).toBe('GIFT_CARD_SOLD');
  });
});
