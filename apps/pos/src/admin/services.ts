/** What the back office needs from outside, passed in so tests can replace it. */
import { createAdminSessionStore } from './session-store';

export interface AdminServices {
  session: ReturnType<typeof createAdminSessionStore>;
  /** The server address the sign-in form starts with. */
  defaultServerUrl: () => Promise<string>;
  /** The browser's own, unless a test replaces it. */
  fetchFn?: typeof fetch;
}

export function createAdminServices(overrides: Omit<AdminServices, 'session'>): AdminServices {
  return { session: createAdminSessionStore(), ...overrides };
}
