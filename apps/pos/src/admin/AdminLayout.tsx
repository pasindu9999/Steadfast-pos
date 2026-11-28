import { NavLink, Outlet } from 'react-router';

import { Button } from '../ui/Button';
import { ConnectionNotice } from './ConnectionNotice';
import { useAdmin, useAdminSession } from './context';
import { LINK } from './styles';

const PAGES = [
  { to: '/admin/products', name: 'Products' },
  { to: '/admin/discrepancies', name: 'Count needed' },
  { to: '/admin/sync-issues', name: 'Sync issues' },
  { to: '/admin/sales', name: 'Sales' },
];

export function AdminLayout() {
  const { services, connection } = useAdmin();
  const signedIn = useAdminSession((state) => state.signedIn);
  if (signedIn === null) return null;
  const { staff, store } = signedIn.session;

  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center gap-4 border-b-2 border-slate-900 px-4 py-2">
        <h1 className="text-lg font-bold">Back office</h1>
        <span>{store.name}</span>
        <nav aria-label="Back office" className="flex flex-wrap gap-4">
          {PAGES.map(({ to, name }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `${LINK} ${isActive ? 'decoration-4' : ''}`}
            >
              {name}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <span>
            {staff.name} ({staff.role})
          </span>
          <Button onClick={() => services.session.getState().signOut()}>Sign out</Button>
          <a href="/" className={LINK}>
            Back to till
          </a>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 p-4">
        <ConnectionNotice />
        <fieldset disabled={connection.status === 'offline'} className="min-w-0 space-y-4">
          <Outlet />
        </fieldset>
      </main>
    </div>
  );
}
