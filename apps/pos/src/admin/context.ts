import { createContext, useContext, useMemo } from 'react';
import { useStore } from 'zustand';

import { ApiRequestError } from '../sync/api-client';
import { type AdminApi, createAdminApi } from './admin-api';
import type { AdminServices } from './services';
import type { AdminSessionState } from './session-store';
import type { Connection } from './use-connection';

export interface AdminContextValue {
  services: AdminServices;
  connection: Connection;
}

export const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdmin(): AdminContextValue {
  const value = useContext(AdminContext);
  if (value === null) throw new Error('AdminContext is missing');
  return value;
}

export function useAdminSession<T>(selector: (state: AdminSessionState) => T): T {
  return useStore(useAdmin().services.session, selector);
}

export type AdminCall = <T>(action: (api: AdminApi) => Promise<T>) => Promise<T>;

const SESSION_ENDED = 'Your session has ended. Sign in again.';

/**
 * Makes a signed-in request. A refused token signs out, and a request that can't reach the server
 * checks the connection.
 */
export function useAdminCall(): AdminCall {
  const { services, connection } = useAdmin();
  const signedIn = useAdminSession((state) => state.signedIn);
  const { recheck } = connection;

  return useMemo(() => {
    const api =
      signedIn &&
      createAdminApi({
        baseUrl: signedIn.baseUrl,
        token: signedIn.session.token,
        fetchFn: services.fetchFn,
      });
    return async <T>(action: (client: AdminApi) => Promise<T>) => {
      if (!api) throw new ApiRequestError('http', 401, 'UNAUTHORIZED');
      try {
        return await action(api);
      } catch (error) {
        if (error instanceof ApiRequestError) {
          if (error.status === 401) services.session.getState().signOut(SESSION_ENDED);
          if (error.kind === 'network') recheck();
        }
        throw error;
      }
    };
  }, [signedIn, services, recheck]);
}
