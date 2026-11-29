// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { dailySalesFixture, fakeAdminServer } from '../../test/fake-admin-server';
import { renderAdmin } from '../../test/render-admin';

const ROUTE = 'GET /admin/sales/today';
const open = (server = fakeAdminServer()) => {
  const view = renderAdmin(server, { route: '/admin/sales' });
  return { ...view, server };
};

/** The figure beside a label in the totals. */
const total = (label: string) => screen.getByText(label).nextElementSibling!.textContent;
const day = () => screen.getByLabelText<HTMLInputElement>('Day');

describe('sales', () => {
  it('asks for today, and shows which day that is', async () => {
    const { server } = open();

    expect(await screen.findByText(/20 November 2026/)).toBeTruthy();
    expect(day().value).toBe('2026-11-20');
    expect(server.sent(ROUTE)[0]!.query).toEqual({});
  });

  it('shows the day’s totals', async () => {
    open();
    await screen.findByText('Net sales');

    expect(total('Net sales')).toBe('$222.00');
    expect(total('Sales (2)')).toBe('$267.00');
    expect(total('GST in sales')).toBe('$24.27');
    expect(total('Paid in cash')).toBe('$89.00');
    expect(total('Paid by card')).toBe('$178.00');
    expect(total('Voided (1)')).toBe('$35.00');
    expect(total('Refunds (1)')).toBe('$45.00');
    expect(total('Refunded in cash')).toBe('$0.00');
    expect(total('Refunded to card')).toBe('$45.00');
  });

  it('lists the sales with their time, status and flags, and the returns', async () => {
    open();

    const sales = await screen.findByRole('table', { name: 'Sales on this day' });
    expect(sales.textContent).toContain('S01-T1-000002');
    expect(sales.textContent).toContain('Price differs from the catalogue');
    expect(sales.textContent).toContain('Voided');
    // 02:00 UTC is 1:00 pm in Sydney.
    expect(sales.textContent).toMatch(/1:00\s?pm/i);
    const returns = screen.getByRole('table', { name: 'Returns on this day' });
    expect(returns.textContent).toContain('R-S01-T2-000001');
    expect(returns.textContent).toContain('$45.00');
  });

  it('shows another day on request', async () => {
    const server = fakeAdminServer({
      [ROUTE]: ({ query }) => ({
        body: dailySalesFixture({ date: query['date'] ?? '2026-11-20', sales: [], returns: [] }),
      }),
    });
    open(server);
    await screen.findByText('No sales on this day.');

    fireEvent.change(day(), { target: { value: '2026-11-19' } });

    expect(await screen.findByText(/19 November 2026/)).toBeTruthy();
    expect(server.sent(ROUTE).at(-1)!.query).toEqual({ date: '2026-11-19' });
  });

  it('asks again on request', async () => {
    const { user, server } = open();
    await screen.findByText('Net sales');

    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() => expect(server.sent(ROUTE)).toHaveLength(2));
  });
});
