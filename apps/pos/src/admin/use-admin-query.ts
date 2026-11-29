import { useCallback, useEffect, useState } from 'react';

import type { AdminApi } from './admin-api';
import { adminMessage } from './admin-message';
import { useAdmin, useAdminCall } from './context';

interface Answer<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/**
 * Loads one screen's data. `key` names what is asked for: it loads again when the key changes, and
 * after a connection comes back to a screen that failed.
 */
export function useAdminQuery<T>(key: string, load: (api: AdminApi) => Promise<T>) {
  const call = useAdminCall();
  const { status } = useAdmin().connection;
  const [answer, setAnswer] = useState<Answer<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  const reload = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    // A slow answer to an earlier question is dropped.
    let stopped = false;
    call(load).then(
      (data) => {
        if (!stopped) setAnswer({ key, data, error: null });
      },
      (reason: unknown) => {
        if (!stopped) setAnswer({ key, data: null, error: adminMessage(reason) });
      },
    );
    return () => {
      stopped = true;
    };
    // `load` is a new function on every render: `key` says when it asks for something else.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [call, key, attempt]);

  const [previousStatus, setPreviousStatus] = useState(status);
  if (status !== previousStatus) {
    setPreviousStatus(status);
    if (status === 'online' && previousStatus === 'offline' && answer?.error) reload();
  }

  const setData = useCallback((data: T) => setAnswer({ key, data, error: null }), [key]);
  const current = answer?.key === key ? answer : null;
  // While the next page loads, the last one stays on screen.
  return {
    data: current ? current.data : (answer?.data ?? null),
    error: current?.error ?? null,
    reload,
    setData,
  };
}
