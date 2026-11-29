import { useState } from 'react';

import type { TerminalState } from '../db/settings-repo';
import type { EnrolmentInput } from '../sync/enrol-terminal';
import { Button } from './Button';
import { enrolmentMessage } from './enrolment-message';
import { ERROR_TEXT, LOADING } from './styles';
import { TextField } from './TextField';

interface EnrolmentScreenProps {
  state: Exclude<TerminalState, 'ready'>;
  defaultApiUrl: string;
  onEnrol: (input: EnrolmentInput) => Promise<void>;
  onDownload: () => Promise<void>;
}

export function EnrolmentScreen({
  state,
  defaultApiUrl,
  onEnrol,
  onDownload,
}: EnrolmentScreenProps) {
  const [apiUrl, setApiUrl] = useState(defaultApiUrl);
  const [enrolmentCode, setEnrolmentCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(enrolmentMessage(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">Set up this terminal</h2>
      {state === 'not_enrolled' ? (
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run(() => onEnrol({ apiUrl, enrolmentCode }));
          }}
        >
          <TextField
            label="Server address"
            type="url"
            required
            value={apiUrl}
            onChange={setApiUrl}
            error={null}
          />
          <TextField
            label="Enrolment code"
            required
            spellCheck={false}
            value={enrolmentCode}
            onChange={setEnrolmentCode}
            error={null}
          />
          <Button type="submit" variant="primary" className="min-h-14 w-full" disabled={busy}>
            Set up terminal
          </Button>
        </form>
      ) : (
        <>
          <p>This terminal is enrolled. It needs the catalogue before it can sell.</p>
          <Button
            variant="primary"
            className="min-h-14 w-full"
            disabled={busy}
            onClick={() => void run(onDownload)}
          >
            Download catalogue
          </Button>
        </>
      )}
      {busy && (
        <p role="status" className={LOADING}>
          Working…
        </p>
      )}
      {error !== null && (
        <p role="alert" className={ERROR_TEXT}>
          {error}
        </p>
      )}
    </section>
  );
}
