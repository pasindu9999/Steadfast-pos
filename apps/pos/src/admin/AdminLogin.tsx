import { adminLoginRequestSchema } from '@pos/core';
import { type FormEvent, useState } from 'react';

import { ApiRequestError } from '../sync/api-client';
import { normaliseApiUrl } from '../sync/api-url';
import { Button } from '../ui/Button';
import { DemoFooter } from '../ui/DemoFooter';
import { ERROR_TEXT, PANEL, WARNING } from '../ui/styles';
import { TextField } from '../ui/TextField';
import { createAdminApi } from './admin-api';
import { adminMessage } from './admin-message';
import { ConnectionNotice } from './ConnectionNotice';
import { useAdmin, useAdminSession } from './context';
import { LINK } from './styles';

interface AdminLoginProps {
  serverUrl: string;
  onServerUrlChange: (url: string) => void;
}

export function AdminLogin({ serverUrl, onServerUrlChange }: AdminLoginProps) {
  const { services, connection } = useAdmin();
  const notice = useAdminSession((state) => state.notice);
  const [storeCode, setStoreCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const baseUrl = normaliseApiUrl(serverUrl);
    if (baseUrl === null) {
      setError('Check the server address. It must start with https://');
      return;
    }
    const request = adminLoginRequestSchema.safeParse({ storeCode, pin });
    if (!request.success) {
      setError('Enter the store code and a 4 to 8 digit PIN.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const api = createAdminApi({ baseUrl, fetchFn: services.fetchFn });
      services.session.getState().signIn(baseUrl, await api.signIn(request.data));
    } catch (reason) {
      setError(adminMessage(reason));
      setPin('');
      setBusy(false);
      if (reason instanceof ApiRequestError && reason.kind === 'network') connection.recheck();
    }
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 p-6">
        <div className={`${PANEL} space-y-4 p-6 shadow-sm`}>
          <h1 className="text-2xl font-bold">Back office sign-in</h1>
          <p>For the owner or a manager. The till keeps working without this.</p>
          <ConnectionNotice />
          {notice !== null && <p className={`${WARNING} p-2 font-semibold`}>{notice}</p>}
          <form noValidate onSubmit={(event) => void submit(event)}>
            <fieldset disabled={busy || connection.status === 'offline'} className="space-y-3">
              <TextField
                label="Server address"
                type="url"
                value={serverUrl}
                onChange={onServerUrlChange}
                error={null}
              />
              <TextField
                label="Store code"
                value={storeCode}
                onChange={setStoreCode}
                error={null}
              />
              <TextField
                label="PIN"
                type="password"
                inputMode="numeric"
                value={pin}
                onChange={setPin}
                error={null}
              />
              <Button type="submit" variant="primary" className="min-h-14 w-full">
                Sign in
              </Button>
            </fieldset>
          </form>
          {error !== null && (
            <p role="alert" className={ERROR_TEXT}>
              {error}
            </p>
          )}
        </div>
        <a href="/" className={`${LINK} self-center`}>
          Back to till
        </a>
      </main>
      <DemoFooter />
    </div>
  );
}
