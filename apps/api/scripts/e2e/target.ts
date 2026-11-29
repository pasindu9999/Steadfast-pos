const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The database the browser tests migrate and empty. It must be named in `E2E_DATABASE_URL`, be on
 * this machine and have `e2e` in its name, so that neither a deployed database nor the development
 * one can be wiped. No `.env` file is read.
 */
export function e2eDatabaseUrl(env: Record<string, string | undefined>): string {
  const value = env['E2E_DATABASE_URL'] ?? '';
  const url = URL.parse(value);
  const allowed =
    url !== null &&
    /^postgres(ql)?:$/.test(url.protocol) &&
    LOCAL_HOSTS.has(url.hostname) &&
    // A `host` parameter would override the host name.
    url.search === '' &&
    url.pathname.slice(1).includes('e2e');
  // The rule, never the value: a connection string holds a password.
  if (!allowed) {
    throw new Error(
      'E2E_DATABASE_URL must be a local Postgres database with "e2e" in its name, and no parameters.',
    );
  }
  return value;
}
