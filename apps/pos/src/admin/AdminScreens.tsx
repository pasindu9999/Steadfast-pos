/** Every back-office address, behind the sign-in. It needs a router around it. */
import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useStore } from 'zustand';

import { normaliseApiUrl } from '../sync/api-url';
import { AdminLayout } from './AdminLayout';
import { AdminLogin } from './AdminLogin';
import { AdminContext } from './context';
import { DiscrepancyListPage } from './discrepancies/DiscrepancyListPage';
import { NewProductPage } from './products/NewProductPage';
import { ProductListPage } from './products/ProductListPage';
import { ProductPage } from './products/ProductPage';
import { ReceiveStockPage } from './products/ReceiveStockPage';
import { SalesPage } from './sales/SalesPage';
import type { AdminServices } from './services';
import { SyncIssuesPage } from './sync-issues/SyncIssuesPage';
import { useConnection } from './use-connection';
import { useDebounced } from './use-debounced';

export function AdminScreens({ services }: { services: AdminServices }) {
  const signedIn = useStore(services.session, (state) => state.signedIn);
  // What the sign-in form holds; `null` until the starting address is known.
  const [serverUrl, setServerUrl] = useState<string | null>(null);
  useEffect(() => {
    let stopped = false;
    void services.defaultServerUrl().then((url) => {
      if (!stopped) setServerUrl((typed) => typed ?? url);
    });
    return () => {
      stopped = true;
    };
  }, [services]);
  const typed = useDebounced(serverUrl, 400);
  const connection = useConnection(
    signedIn?.baseUrl ?? normaliseApiUrl(typed ?? ''),
    services.fetchFn,
  );

  return (
    <AdminContext value={{ services, connection }}>
      {signedIn === null ? (
        <AdminLogin serverUrl={serverUrl ?? ''} onServerUrlChange={setServerUrl} />
      ) : (
        <Routes>
          <Route path="/admin" element={<AdminLayout />}>
            <Route path="products" element={<ProductListPage />} />
            <Route path="products/new" element={<NewProductPage />} />
            <Route path="products/:id" element={<ProductPage />} />
            <Route path="products/:id/receive" element={<ReceiveStockPage />} />
            <Route path="discrepancies" element={<DiscrepancyListPage />} />
            <Route path="sync-issues" element={<SyncIssuesPage />} />
            <Route path="sales" element={<SalesPage />} />
            <Route path="*" element={<Navigate to="/admin/products" replace />} />
            <Route index element={<Navigate to="/admin/products" replace />} />
          </Route>
        </Routes>
      )}
    </AdminContext>
  );
}
