/**
 * Limits PIN guessing at the back office (ARCH §11). Kept in memory, which suits the single API
 * instance: a restart forgets it.
 */
const CLIENT_LIMIT = 5;
const STORE_LIMIT = 30;
const WINDOW_MS = 15 * 60_000;
const LOCK_MS = 5 * 60_000;
/** Above this many entries, the finished ones are dropped. */
const SWEEP_ABOVE = 1000;

interface Entry {
  /** When each counted attempt was made. */
  attempts: number[];
  /** 0 when not locked. */
  lockedUntil: number;
}

export class LoginLockout {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly now: () => number = Date.now) {}

  get size(): number {
    return this.entries.size;
  }

  /**
   * Counts an attempt before the PIN is checked, so guesses sent together can't pass the limit.
   * Returns how long to wait, in milliseconds, or `null` if the attempt may go ahead.
   */
  begin(storeCode: string, client: string): number | null {
    const time = this.now();
    this.sweep(time);
    const limits = [
      { key: clientKey(storeCode, client), limit: CLIENT_LIMIT },
      { key: storeCode, limit: STORE_LIMIT },
    ];
    const wait = Math.max(
      ...limits.map(({ key }) => (this.entries.get(key)?.lockedUntil ?? 0) - time),
    );
    if (wait > 0) return wait;

    for (const { key, limit } of limits) {
      const entry = this.current(key, time);
      entry.attempts.push(time);
      if (entry.attempts.length >= limit) entry.lockedUntil = time + LOCK_MS;
    }
    return null;
  }

  /** The attempt just begun was right: it counts against nobody. */
  succeeded(storeCode: string, client: string): void {
    this.entries.delete(clientKey(storeCode, client));
    const store = this.entries.get(storeCode);
    if (!store) return;
    store.attempts.pop();
    if (store.attempts.length < STORE_LIMIT) store.lockedUntil = 0;
  }

  /** The entry for a key, without expired attempts, and empty again once a lock has ended. */
  private current(key: string, time: number): Entry {
    const entry = this.entries.get(key);
    const lockEnded = entry !== undefined && entry.lockedUntil > 0 && entry.lockedUntil <= time;
    const next: Entry =
      entry === undefined || lockEnded
        ? { attempts: [], lockedUntil: 0 }
        : { ...entry, attempts: entry.attempts.filter((at) => time - at <= WINDOW_MS) };
    this.entries.set(key, next);
    return next;
  }

  private sweep(time: number): void {
    if (this.entries.size < SWEEP_ABOVE) return;
    for (const [key, { attempts, lockedUntil }] of this.entries) {
      if (lockedUntil <= time && attempts.every((at) => time - at > WINDOW_MS)) {
        this.entries.delete(key);
      }
    }
  }
}

// A store code holds no space, so a client's key can't be mistaken for a store's.
const clientKey = (storeCode: string, client: string) => `${storeCode} ${client}`;
