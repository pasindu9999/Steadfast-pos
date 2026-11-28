/**
 * Whether the back office can reach its server, judged by the health check (ARCH §4.7). The
 * browser's own "online" flag is only a hint to check again.
 */
import { useCallback, useEffect, useState } from 'react';

import { createApiClient } from '../sync/api-client';

/** Often while it can't be reached: a sleeping server takes about a minute to wake. */
const OFFLINE_RETRY_MS = 5_000;
const ONLINE_RECHECK_MS = 30_000;

export interface Connection {
  /** `checking` until the first answer, or while there is no server address to try. */
  status: 'checking' | 'online' | 'offline';
  recheck: () => void;
}

export function useConnection(baseUrl: string | null, fetchFn?: typeof fetch): Connection {
  const [result, setResult] = useState<{ baseUrl: string; online: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const recheck = useCallback(() => setAttempt((count) => count + 1), []);

  useEffect(() => {
    if (baseUrl === null) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const client = createApiClient({ baseUrl, fetchFn });

    async function check(url: string) {
      clearTimeout(timer);
      const online = await client.health().then(
        () => true,
        () => false,
      );
      if (stopped) return;
      setResult({ baseUrl: url, online });
      clearTimeout(timer);
      timer = setTimeout(() => void check(url), online ? ONLINE_RECHECK_MS : OFFLINE_RETRY_MS);
    }
    const changed = () => void check(baseUrl);

    changed();
    window.addEventListener('online', changed);
    window.addEventListener('offline', changed);
    return () => {
      stopped = true;
      clearTimeout(timer);
      window.removeEventListener('online', changed);
      window.removeEventListener('offline', changed);
    };
  }, [baseUrl, fetchFn, attempt]);

  // An answer about another address says nothing about this one.
  const known = result !== null && result.baseUrl === baseUrl;
  return { status: known ? (result.online ? 'online' : 'offline') : 'checking', recheck };
}
