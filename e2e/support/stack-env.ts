/**
 * The database the stack tests empty before each test. The default is the local Docker database's
 * throwaway login. The API refuses anything that is not local and named for these tests.
 */
export const E2E_DATABASE_URL =
  process.env['E2E_DATABASE_URL'] ||
  // The speed test fills a database of its own, so the others never start from 4,000 variants.
  `postgresql://pos:pos@127.0.0.1:5432/pos_e2e${process.env['E2E_PERF'] ? '_perf' : ''}`;
