// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  adminProductFixture,
  adminVariantFixture,
  BLACK_L_ID,
  BLACK_M_ID,
  failure,
  fakeAdminServer,
  listFixture,
  PRODUCT_ID,
  SHIRTS_ID,
} from '../../test/fake-admin-server';
import { renderAdmin } from '../../test/render-admin';

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const PRODUCT_ROUTE = `/admin/products/${PRODUCT_ID}`;
const alertText = async () => (await screen.findByRole('alert')).textContent;
const statusText = async () => (await screen.findByRole('status')).textContent;

describe('product list', () => {
  it('shows each product with its price range and stock', async () => {
    renderAdmin(fakeAdminServer());

    const link = await screen.findByRole('link', { name: 'Linen Shirt' });
    expect(link.getAttribute('href')).toBe(PRODUCT_ROUTE);
    const row = link.closest('tr')!;
    expect(row.textContent).toContain('Shirts');
    expect(row.textContent).toContain('$89.00 – $99.00');
    expect(within(row).getByText('42')).toBeTruthy();
  });

  it('searches, and shows archived products on request', async () => {
    const server = fakeAdminServer();
    const { user } = renderAdmin(server);
    await screen.findByRole('link', { name: 'Linen Shirt' });

    await user.type(field('Search name, SKU or barcode'), 'lin');
    await waitFor(() =>
      expect(server.sent('GET /admin/products').at(-1)!.query).toMatchObject({ q: 'lin' }),
    );
    await user.click(field('Show archived'));

    await waitFor(() =>
      expect(server.sent('GET /admin/products').at(-1)!.query).toEqual({
        q: 'lin',
        archived: 'true',
        page: '1',
      }),
    );
  });

  it('pages through a long list', async () => {
    const server = fakeAdminServer({
      'GET /admin/products': ({ query }) => ({
        body: listFixture({ total: 30, page: Number(query['page']) }),
      }),
    });
    const { user } = renderAdmin(server);
    await screen.findByText('Page 1 of 2');
    expect(button('Previous page').disabled).toBe(true);

    await user.click(button('Next page'));

    expect(await screen.findByText('Page 2 of 2')).toBeTruthy();
    expect(button('Next page').disabled).toBe(true);
  });

  it('says when nothing matches', async () => {
    renderAdmin(
      fakeAdminServer({ 'GET /admin/products': { body: listFixture({ products: [], total: 0 }) } }),
    );

    expect(await screen.findByText('No products found.')).toBeTruthy();
  });

  it('offers to try again after a server error', async () => {
    const server = fakeAdminServer({ 'GET /admin/products': failure(500, 'INTERNAL_ERROR') });
    const { user } = renderAdmin(server);
    expect(await alertText()).toMatch(/server had a problem/);

    server.routes['GET /admin/products'] = { body: listFixture() };
    await user.click(button('Try again'));

    expect(await screen.findByRole('link', { name: 'Linen Shirt' })).toBeTruthy();
  });
});

describe('new product', () => {
  async function open(server = fakeAdminServer()) {
    const view = renderAdmin(server, { route: '/admin/products/new' });
    await screen.findByRole('option', { name: 'Shirts' });
    return { ...view, server };
  }

  async function fill(user: Awaited<ReturnType<typeof open>>['user']) {
    await user.type(field('Product name'), 'Linen Shirt');
    await user.selectOptions(screen.getByLabelText('Category'), SHIRTS_ID);
    await user.type(field('Colours, separated by commas'), 'Black');
    await user.clear(field('Sizes, separated by commas'));
    await user.type(field('Sizes, separated by commas'), 'M, L');
    await user.type(field('Price for every variant'), '89');
  }

  it('builds the variant matrix and creates the product', async () => {
    const server = fakeAdminServer({
      'POST /admin/products': { status: 201, body: { product: adminProductFixture() } },
    });
    const { user } = await open(server);
    await fill(user);
    expect(field('SKU for Black / M').value).toBe('LINSHI-BLA-M');
    await user.type(field('Barcode for Black / M'), '2000000000015');
    await user.clear(field('Opening stock for Black / L'));
    await user.type(field('Opening stock for Black / L'), '3');

    await user.click(button('Create product'));

    expect(await screen.findByRole('heading', { name: 'Linen Shirt' })).toBeTruthy();
    expect(await statusText()).toMatch(/next sync/);
    expect(server.sent('POST /admin/products')[0]!.body).toEqual({
      name: 'Linen Shirt',
      brand: null,
      categoryId: SHIRTS_ID,
      description: null,
      variants: [
        {
          sku: 'LINSHI-BLA-M',
          barcode: '2000000000015',
          size: 'M',
          color: 'Black',
          priceCents: 8900,
          initialQty: 0,
        },
        {
          sku: 'LINSHI-BLA-L',
          barcode: null,
          size: 'L',
          color: 'Black',
          priceCents: 8900,
          initialQty: 3,
        },
      ],
    });
  });

  it('names the SKU that is taken, and keeps the form', async () => {
    const server = fakeAdminServer({
      'POST /admin/products': failure(409, 'DUPLICATE_SKU', { values: ['LINSHI-BLA-M'] }),
    });
    const { user } = await open(server);
    await fill(user);

    await user.click(button('Create product'));

    expect(await alertText()).toMatch(/SKU already used: LINSHI-BLA-M/);
    expect(field('Product name').value).toBe('Linen Shirt');
  });

  it('explains a missing price without sending anything', async () => {
    const { user, server } = await open();
    await fill(user);
    await user.clear(field('Price for every variant'));

    await user.click(button('Create product'));

    expect(await alertText()).toMatch(/Black \/ M.*price/);
    expect(server.sent('POST /admin/products')).toEqual([]);
  });
});

describe('product page', () => {
  async function open(server = fakeAdminServer()) {
    const view = renderAdmin(server, { route: PRODUCT_ROUTE });
    await screen.findByRole('heading', { name: 'Linen Shirt' });
    return { ...view, server };
  }

  it('shows each variant with its stock', async () => {
    await open();

    expect(field('SKU for Black / M').value).toBe('LIN-BLK-M');
    expect(field('Price for Black / M').value).toBe('89.00');
    expect(screen.getByRole('row', { name: /Black \/ L/ }).textContent).toContain('-1');
    expect(screen.getByRole('link', { name: 'Receive stock' }).getAttribute('href')).toBe(
      `${PRODUCT_ROUTE}/receive`,
    );
  });

  it('saves only the details that changed', async () => {
    const server = fakeAdminServer({
      [`PATCH /admin/products/${PRODUCT_ID}`]: {
        body: { product: adminProductFixture({ name: 'Linen Overshirt' }) },
      },
    });
    const { user } = await open(server);
    await user.clear(field('Product name'));
    await user.type(field('Product name'), 'Linen Overshirt');

    await user.click(button('Save details'));

    expect(await screen.findByRole('heading', { name: 'Linen Overshirt' })).toBeTruthy();
    expect(server.sent(`PATCH /admin/products/${PRODUCT_ID}`)[0]!.body).toEqual({
      name: 'Linen Overshirt',
    });
  });

  it('sends nothing when nothing changed', async () => {
    const { user, server } = await open();

    await user.click(button('Save details'));
    await user.click(button('Save Black / M'));

    expect(server.requests.filter((request) => request.route.startsWith('PATCH'))).toEqual([]);
  });

  it('saves a variant’s new price', async () => {
    const server = fakeAdminServer({
      [`PATCH /admin/variants/${BLACK_M_ID}`]: {
        body: {
          product: adminProductFixture({
            variants: [adminVariantFixture({ priceCents: 9500 })],
          }),
        },
      },
    });
    const { user } = await open(server);
    await user.clear(field('Price for Black / M'));
    await user.type(field('Price for Black / M'), '95');

    await user.click(button('Save Black / M'));

    await waitFor(() => expect(field('Price for Black / M').value).toBe('95.00'));
    expect(server.sent(`PATCH /admin/variants/${BLACK_M_ID}`)[0]!.body).toEqual({
      priceCents: 9500,
    });
  });

  it('refuses a price that is not money', async () => {
    const { user, server } = await open();
    await user.clear(field('Price for Black / M'));

    await user.click(button('Save Black / M'));

    expect(await alertText()).toMatch(/price/i);
    expect(server.requests.filter((request) => request.route.startsWith('PATCH'))).toEqual([]);
  });

  it('archives only after a second tap', async () => {
    const server = fakeAdminServer({
      [`PATCH /admin/products/${PRODUCT_ID}`]: {
        body: { product: adminProductFixture({ isActive: false }) },
      },
    });
    const { user } = await open(server);

    await user.click(button('Archive product'));
    expect(server.sent(`PATCH /admin/products/${PRODUCT_ID}`)).toEqual([]);
    await user.click(button('Confirm archive'));

    expect(await screen.findByRole('button', { name: 'Restore product' })).toBeTruthy();
    expect(server.sent(`PATCH /admin/products/${PRODUCT_ID}`)[0]!.body).toEqual({
      isActive: false,
    });
  });

  it('archives one variant', async () => {
    const server = fakeAdminServer({
      [`PATCH /admin/variants/${BLACK_L_ID}`]: { body: { product: adminProductFixture() } },
    });
    const { user } = await open(server);

    await user.click(button('Archive Black / L'));

    await waitFor(() =>
      expect(server.sent(`PATCH /admin/variants/${BLACK_L_ID}`)[0]!.body).toEqual({
        isActive: false,
      }),
    );
  });
});

describe('receive stock', () => {
  const RECEIVE = 'POST /admin/stock/receive';
  const ok = { body: { added: 1, inventory: [] } };
  const sentLines = (server: ReturnType<typeof fakeAdminServer>, index: number) =>
    (server.sent(RECEIVE)[index]!.body as { lines: { movementId: string; qty: number }[] }).lines;

  async function open(server: ReturnType<typeof fakeAdminServer>) {
    const view = renderAdmin(server, { route: `${PRODUCT_ROUTE}/receive` });
    await screen.findByLabelText('Quantity received of Black / M');
    return view;
  }

  const enter = async (user: Awaited<ReturnType<typeof open>>['user'], qty: string) => {
    await user.clear(field('Quantity received of Black / M'));
    await user.type(field('Quantity received of Black / M'), qty);
    await user.click(button('Receive stock'));
  };

  it('sends the quantities entered, each with its own id', async () => {
    const server = fakeAdminServer({ [RECEIVE]: ok });
    const { user } = await open(server);
    await user.type(field('Note (optional)'), 'Invoice 42');

    await enter(user, '3');

    expect(await statusText()).toMatch(/Received 3 units/);
    expect(server.sent(RECEIVE)[0]!.body).toEqual({
      lines: [
        {
          movementId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
          variantId: BLACK_M_ID,
          qty: 3,
        },
      ],
      note: 'Invoice 42',
    });
    expect(field('Quantity received of Black / M').value).toBe('');
  });

  it('keeps the ids when sending again, and takes new ones for the next delivery', async () => {
    const server = fakeAdminServer({ [RECEIVE]: failure(500, 'INTERNAL_ERROR') });
    const { user } = await open(server);
    await enter(user, '3');
    expect(await alertText()).toMatch(/server had a problem/);

    server.routes[RECEIVE] = ok;
    await user.click(button('Receive stock'));
    await screen.findByRole('status');
    await enter(user, '1');
    await waitFor(() => expect(server.sent(RECEIVE)).toHaveLength(3));

    expect(sentLines(server, 1)[0]!.movementId).toBe(sentLines(server, 0)[0]!.movementId);
    expect(sentLines(server, 2)[0]!.movementId).not.toBe(sentLines(server, 0)[0]!.movementId);
  });

  it('after a clash, shows the fresh stock and starts the delivery again', async () => {
    const server = fakeAdminServer({ [RECEIVE]: failure(409, 'DUPLICATE_ID') });
    const { user } = await open(server);

    await enter(user, '3');

    expect(await alertText()).toMatch(/already recorded/);
    await waitFor(() => expect(server.sent(`GET /admin/products/${PRODUCT_ID}`)).toHaveLength(2));
    expect(field('Quantity received of Black / M').value).toBe('');
  });

  it.each(['', '0', '-2', '1.5'])('sends nothing for a quantity of "%s"', async (qty) => {
    const server = fakeAdminServer({ [RECEIVE]: ok });
    const { user } = await open(server);
    if (qty !== '') await user.type(field('Quantity received of Black / M'), qty);

    await user.click(button('Receive stock'));

    expect(await alertText()).toMatch(/quantit/i);
    expect(server.sent(RECEIVE)).toEqual([]);
  });

  it('leaves out archived variants', async () => {
    const server = fakeAdminServer({
      [`GET /admin/products/${PRODUCT_ID}`]: {
        body: {
          product: adminProductFixture({
            variants: [
              adminVariantFixture(),
              adminVariantFixture({ id: BLACK_L_ID, size: 'L', isActive: false }),
            ],
          }),
        },
      },
    });

    await open(server);

    expect(screen.queryByLabelText('Quantity received of Black / L')).toBeNull();
  });
});
