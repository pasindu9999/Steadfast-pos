import { AdminApp } from './admin/AdminApp';
import { isAdminPath } from './admin/admin-path';
import { TillApp } from './ui/TillApp';

export function App() {
  // The back office is a screen apart: it needs no enrolment and starts no sync.
  const path = typeof window === 'undefined' ? '/' : window.location.pathname;
  return isAdminPath(path) ? <AdminApp /> : <TillApp />;
}
