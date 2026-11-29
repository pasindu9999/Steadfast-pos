import { Button } from '../ui/Button';

/** What a screen shows while its data is on the way, or didn't arrive. */
export function QueryState({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (error === null) return <p>Loading…</p>;
  return (
    <div className="space-y-2">
      <p role="alert" className="font-semibold text-red-800">
        {error}
      </p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  );
}
