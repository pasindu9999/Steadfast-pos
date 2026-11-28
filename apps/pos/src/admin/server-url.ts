import type { PosDatabase } from '../db/database';
import { getSetting } from '../db/settings-repo';

/** The server this device's till uses, or else the one the app was built for. */
export async function defaultServerUrl(database: PosDatabase, builtFor: string): Promise<string> {
  // A device whose storage can't be read can still use the back office.
  const enrolled = await getSetting(database, 'apiUrl').catch(() => undefined);
  return enrolled ?? builtFor;
}
