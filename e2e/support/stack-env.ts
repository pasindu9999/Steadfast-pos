/**
 * The database the stack tests empty before each test. The default is the local Docker database's
 * throwaway login. The API refuses anything that is not local and named for these tests.
 */
export const E2E_DATABASE_URL =
  process.env['E2E_DATABASE_URL'] || 'postgresql://pos:pos@127.0.0.1:5432/pos_e2e';
