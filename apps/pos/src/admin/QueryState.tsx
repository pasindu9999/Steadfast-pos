import { Button } from '../ui/Button';
import { ERROR_TEXT, LOADING } from '../ui/styles';

/** What a screen shows while its data is on the way, or didn't arrive. */
export function QueryState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (error === null) return <p className={LOADING}>Loading…</p>;
  return (
    <div className="space-y-2">
      <p role="alert" className={ERROR_TEXT}>
        {error}
      </p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
