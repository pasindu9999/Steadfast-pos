/** The back office (ARCH §7.1): online only, with its own sign-in. It runs no sync. */
import { BrowserRouter } from 'react-router';

import { db } from '../db/database';
import { AdminScreens } from './AdminScreens';
import { defaultServerUrl } from './server-url';
import { createAdminServices } from './services';

const services = createAdminServices({
  defaultServerUrl: () => defaultServerUrl(db, import.meta.env.VITE_API_URL ?? ''),
});

export function AdminApp() {
  return (
    <BrowserRouter>
      <AdminScreens services={services} />
    </BrowserRouter>
  );
}
