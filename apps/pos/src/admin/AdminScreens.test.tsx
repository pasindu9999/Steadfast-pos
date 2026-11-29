// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  ADMIN_TOKEN,
  failure,
  fakeAdminServer,
  PRODUCT_ID,
  SERVER,
} from '../test/fake-admin-server';
import { renderAdmin } from '../test/render-admin';
import { DEMO_FOOTER } from '../print/receipt-text';

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
const signInButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Sign in' });
const findProducts = () => screen.findByRole('heading', { name: 'Products' });

async function openSignIn(server = fakeAdminServer()) {
  const view = renderAdmin(server, { signedIn: false });
  await waitFor(() => expect(field('Server address').value).toBe(SERVER));
  return { ...view, server };
}

async function signIn(user: Awaited<ReturnType<typeof openSignIn>>['user'], pin = '9999') {
  await user.type(field('Store code'), 's01');
  await user.type(field('PIN'), pin);
  await user.click(signInButton());
}

describe('back office sign-in', () => {
  it.each([
    '/admin',
    '/admin/products',
    '/admin/products/new',
    `/admin/products/${PRODUCT_ID}`,
    `/admin/products/${PRODUCT_ID}/receive`,
    '/admin/discrepancies',
    '/admin/sync-issues',
    '/admin/sales',
    '/admin/anything',
  ])('guards %s, asking the server for nothing', async (route) => {
    const server = fakeAdminServer();

    renderAdmin(server, { route, signedIn: false });

    expect(await screen.findByRole('heading', { name: 'Back office sign-in' })).toBeTruthy();
    expect(server.requests).toEqual([]);
  });

  it('carries the demo watermark in its footer, signed in or not', async () => {
    const { user } = await openSignIn();
    const footer = () => screen.getByRole('contentinfo').textContent;

    expect(footer()).toBe(DEMO_FOOTER);
    await signIn(user);
    await findProducts();

    expect(footer()).toBe(DEMO_FOOTER);
  });

  it('offers the way back to the till', async () => {
    await openSignIn();

    expect(screen.getByRole('link', { name: 'Back to till' }).getAttribute('href')).toBe('/');
  });

  it('signs in with the store code and PIN, then sends the token', async () => {
    const { user, server } = await openSignIn();

    await signIn(user);

    expect(await findProducts()).toBeTruthy();
    expect(server.sent('POST /admin/session')[0]!.body).toEqual({ storeCode: 'S01', pin: '9999' });
    await waitFor(() => expect(server.sent('GET /admin/products')).not.toHaveLength(0));
    expect(server.sent('GET /admin/products')[0]!.token).toBe(`Bearer ${ADMIN_TOKEN}`);
  });

  it('hides the PIN as it is typed', async () => {
    await openSignIn();

    expect(field('PIN').type).toBe('password');
  });

  it.each([
    [401, 'INVALID_CREDENTIALS', /store code or PIN isn’t right/],
    [429, 'LOGIN_LOCKED', /Too many attempts/],
    [429, 'RATE_LIMITED', /Too many requests/],
    [500, 'INTERNAL_ERROR', /server had a problem/],
  ])('words a %i %s refusal and clears the PIN', async (status, code, message) => {
    const server = fakeAdminServer({ 'POST /admin/session': failure(status, code) });
    const { user } = await openSignIn(server);

    await signIn(user);

    expect((await screen.findByRole('alert')).textContent).toMatch(message);
    expect(screen.queryByText(/details for developers/)).toBeNull();
    expect(field('PIN').value).toBe('');
  });

  it.each([
    ['an address without https', 'Server address', 'http://shop.example.com', /server address/i],
    ['a short PIN', 'PIN', '99', /4 to 8 digit PIN/],
  ])('sends nothing for %s', async (_, name, value, message) => {
    const { user, server } = await openSignIn();
    await user.type(field('Store code'), 'S01');
    await user.type(field('PIN'), '9999');
    await user.clear(field(name));
    await user.type(field(name), value);

    await user.click(signInButton());

    expect((await screen.findByRole('alert')).textContent).toMatch(message);
    expect(server.requests).toEqual([]);
  });

  it('signs out', async () => {
    const { user } = renderAdmin(fakeAdminServer());
    await findProducts();

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(screen.getByRole('heading', { name: 'Back office sign-in' })).toBeTruthy();
  });

  it('returns to sign-in when the server no longer accepts the session', async () => {
    const server = fakeAdminServer({ 'GET /admin/products': failure(401, 'UNAUTHORIZED') });

    const { services } = renderAdmin(server);

    expect(await screen.findByRole('heading', { name: 'Back office sign-in' })).toBeTruthy();
    expect(screen.getByText(/session has ended/i)).toBeTruthy();
    expect(services.session.getState().signedIn).toBeNull();
  });

  it('keeps the session in memory only', async () => {
    const { user } = await openSignIn();
    await signIn(user);
    await findProducts();

    expect(JSON.stringify({ ...localStorage })).not.toContain(ADMIN_TOKEN);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(ADMIN_TOKEN);
    expect(document.cookie).toBe('');
  });
});

describe('without a connection', () => {
  it('says so on the sign-in screen and holds the form until it is back', async () => {
    const server = fakeAdminServer();
    server.online = false;
    const { user } = renderAdmin(server, { signedIn: false });

    expect(await screen.findByText('Requires connection')).toBeTruthy();
    expect(signInButton().matches(':disabled')).toBe(true);

    server.online = true;
    await user.click(screen.getByRole('button', { name: 'Check again' }));

    await waitFor(() => expect(screen.queryByText('Requires connection')).toBeNull());
    expect(signInButton().matches(':disabled')).toBe(false);
  });

  it('says so when signed in, and loads the screen once it is back', async () => {
    const server = fakeAdminServer();
    server.online = false;
    const { user } = renderAdmin(server);

    expect(await screen.findByText('Requires connection')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Linen Shirt' })).toBeNull();

    server.online = true;
    await user.click(screen.getByRole('button', { name: 'Check again' }));

    expect(await screen.findByRole('link', { name: 'Linen Shirt' })).toBeTruthy();
  });
});

describe('the back office menu', () => {
  it.each(['Count needed', 'Sync issues', 'Sales', 'Products'])('opens %s', async (name) => {
    const { user } = renderAdmin(fakeAdminServer(), { route: '/admin/products/new' });

    await user.click(await screen.findByRole('link', { name }));

    expect(await screen.findByRole('heading', { name, level: 2 })).toBeTruthy();
  });
});
