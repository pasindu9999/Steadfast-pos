import { NavLink, Outlet } from 'react-router';

import { Button } from '../ui/Button';
import { DemoFooter } from '../ui/DemoFooter';
import { ConnectionNotice } from './ConnectionNotice';
import { useAdmin, useAdminSession } from './context';
import { LINK } from './styles';

const PAGES = [
  { to: '/admin/products', name: 'Products' },
  { to: '/admin/discrepancies', name: 'Count needed' },
  { to: '/admin/sync-issues', name: 'Sync issues' },
  { to: '/admin/sales', name: 'Sales' },
];

const TAB =
  'inline-flex min-h-12 min-w-20 items-center justify-center rounded-t-md border-b-4 px-4 font-semibold';

export function AdminLayout() {
  const { services, connection } = useAdmin();
  const signedIn = useAdminSession((state) => state.signedIn);
  if (signedIn === null) return null;
  const { staff, store } = signedIn.session;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-300 bg-white px-4 pt-2">
        <div className="leading-tight">
          <h1 className="text-lg font-bold">Back office</h1>
          <p className="text-sm text-slate-600">{store.name}</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <span>
            {staff.name} ({staff.role})
          </span>
          <Button onClick={() => services.session.getState().signOut()}>Sign out</Button>
          <a href="/" className={LINK}>
            Back to till
          </a>
        </div>
        {/* A row of its own, so that it never wraps around the names. */}
        <nav aria-label="Back office" className="flex w-full flex-wrap gap-1">
          {PAGES.map(({ to, name }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `${TAB} ${isActive ? 'border-slate-900 bg-slate-200' : 'border-transparent hover:bg-slate-100'}`
              }
            >
              {name}
            </NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 space-y-4 p-4">
        <ConnectionNotice />
        <fieldset disabled={connection.status === 'offline'} className="min-w-0 space-y-4">
          <Outlet />
        </fieldset>
      </main>
      <DemoFooter />
    </div>
  );
}
