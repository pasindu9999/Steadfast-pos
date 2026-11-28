// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  DISCREPANCY_ID,
  discrepancyFixture,
  failure,
  fakeAdminServer,
  type FakeAdminServer,
  PRODUCT_ID,
} from '../../test/fake-admin-server';
import { renderAdmin } from '../../test/render-admin';

const NAME = 'Linen Shirt — Black / M';
const RESOLVE = `PATCH /admin/discrepancies/${DISCREPANCY_ID}`;
const LIST = 'GET /admin/discrepancies';

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(`${label} ${NAME}`);
const save = () => screen.getByRole('button', { name: `Save count for ${NAME}` });
const alertText = async () => (await screen.findByRole('alert')).textContent;

async function open(server: FakeAdminServer = fakeAdminServer()) {
  const view = renderAdmin(server, { route: '/admin/discrepancies' });
  await screen.findByRole('heading', { name: NAME });
  return { ...view, server };
}

async function fill(user: Awaited<ReturnType<typeof open>>['user'], counted = '2') {
  await user.type(field('Counted quantity of'), counted);
  await user.selectOptions(field('Reason for'), 'unlogged_return');
}

describe('count needed', () => {
  it('says to sync the tills first, and shows what went wrong where', async () => {
    await open();

    expect(screen.getByText(/Sync now.*both tills/)).toBeTruthy();
    const item = screen.getByRole('article', { name: NAME });
    expect(item.textContent).toContain('LIN-BLK-M');
    expect(item.textContent).toContain('System shows -1');
    expect(item.textContent).toContain('S01-T2-000001');
    expect(item.textContent).toContain('T2');
    expect(screen.getByRole('link', { name: 'View product' }).getAttribute('href')).toBe(
      `/admin/products/${PRODUCT_ID}`,
    );
  });

  it('says when there is nothing to count', async () => {
    renderAdmin(fakeAdminServer({ [LIST]: { body: { discrepancies: [] } } }), {
      route: '/admin/discrepancies',
    });

    expect(await screen.findByText('Nothing to count.')).toBeTruthy();
  });

  it('saves the count with the level it was compared with', async () => {
    const server = fakeAdminServer({ [RESOLVE]: { body: { onHand: 2, adjustment: 3 } } });
    const { user } = await open(server);
    await fill(user);
    await user.type(field('Note for'), 'Fitting room');
    server.routes[LIST] = { body: { discrepancies: [] } };

    await user.click(save());

    expect((await screen.findByRole('status')).textContent).toMatch(/is now 2.*adjusted by \+3/);
    expect(await screen.findByText('Nothing to count.')).toBeTruthy();
    expect(server.sent(RESOLVE)[0]!.body).toEqual({
      countedQty: 2,
      onHandSeen: -1,
      reason: 'unlogged_return',
      note: 'Fitting room',
    });
  });

  it('refreshes after the stock changed, and keeps the count to check', async () => {
    const server = fakeAdminServer({ [RESOLVE]: failure(409, 'STOCK_CHANGED', { onHand: -2 }) });
    const { user } = await open(server);
    await fill(user);
    server.routes[LIST] = { body: { discrepancies: [discrepancyFixture({ onHand: -2 })] } };

    await user.click(save());

    expect(await alertText()).toMatch(/stock changed/i);
    await waitFor(() =>
      expect(screen.getByRole('article').textContent).toContain('System shows -2'),
    );
    expect(field('Counted quantity of').value).toBe('2');

    server.routes[RESOLVE] = { body: { onHand: 2, adjustment: 4 } };
    await user.click(save());
    await waitFor(() => expect(server.sent(RESOLVE)).toHaveLength(2));
    expect(server.sent(RESOLVE)[1]!.body).toMatchObject({ onHandSeen: -2 });
  });

  it('refreshes when someone else got there first', async () => {
    const server = fakeAdminServer({ [RESOLVE]: failure(409, 'ALREADY_RESOLVED') });
    const { user } = await open(server);
    await fill(user);
    server.routes[LIST] = { body: { discrepancies: [] } };

    await user.click(save());

    expect(await alertText()).toMatch(/already resolved/i);
    expect(await screen.findByText('Nothing to count.')).toBeTruthy();
  });

  it.each<[string, string, string | null, RegExp]>([
    ['no count', '', 'miscount', /counted quantity/],
    ['a negative count', '-1', 'miscount', /counted quantity/],
    ['part of a unit', '1.5', 'miscount', /counted quantity/],
    ['no reason', '2', null, /reason/i],
  ])('sends nothing with %s', async (_, counted, reason, message) => {
    const { user, server } = await open();
    if (counted !== '') await user.type(field('Counted quantity of'), counted);
    if (reason !== null) await user.selectOptions(field('Reason for'), reason);

    await user.click(save());

    expect(await alertText()).toMatch(message);
    expect(server.sent(RESOLVE)).toEqual([]);
  });

  it('accepts a count of zero', async () => {
    const server = fakeAdminServer({ [RESOLVE]: { body: { onHand: 0, adjustment: 1 } } });
    const { user } = await open(server);
    await fill(user, '0');

    await user.click(save());

    await waitFor(() => expect(server.sent(RESOLVE)[0]?.body).toMatchObject({ countedQty: 0 }));
  });
});
