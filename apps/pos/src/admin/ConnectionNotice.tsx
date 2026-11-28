import { Button } from '../ui/Button';
import { useAdmin } from './context';

/** Shown while the server can't be reached. The back office has no offline mode. */
export function ConnectionNotice() {
  const { status, recheck } = useAdmin().connection;
  if (status !== 'offline') return null;

  return (
    <div role="alert" className="space-y-2 rounded-md bg-amber-200 p-3 text-amber-950">
      <p className="text-xl font-bold">Requires connection</p>
      <p>
        The back office works only online. Checking again automatically: a sleeping server can take
        about a minute to wake.
      </p>
      <Button onClick={recheck}>Check again</Button>
    </div>
  );
}
