/** Renders the back office as the app does. Needs the jsdom environment. */
import { cleanup, render } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach } from 'vitest';

import { AdminScreens } from '../admin/AdminScreens';
import { createAdminServices } from '../admin/services';
import { type FakeAdminServer, SERVER, sessionFixture } from './fake-admin-server';

afterEach(cleanup);

export function renderAdmin(
  server: FakeAdminServer,
  { route = '/admin/products', signedIn = true } = {},
) {
  const services = createAdminServices({
    fetchFn: server.fetchFn,
    defaultServerUrl: () => Promise.resolve(SERVER),
  });
  if (signedIn) services.session.getState().signIn(SERVER, sessionFixture);
  const user = userEvent.setup();
  render(
    <MemoryRouter initialEntries={[route]}>
      <AdminScreens services={services} />
    </MemoryRouter>,
  );
  return { user, services };
}
