/** Which database the browser tests may empty (CLAUDE.md: nothing destructive outside local). */
import { describe, expect, it } from 'vitest';

import { e2eDatabaseUrl } from '../scripts/e2e/target.js';

const LOCAL = 'postgresql://pos:pos@127.0.0.1:5432/pos_e2e';

describe('e2eDatabaseUrl', () => {
  it.each([
    LOCAL,
    'postgresql://pos:pos@localhost:5432/pos_e2e',
    'postgres://pos:pos@[::1]:5432/e2e',
  ])('allows %s', (url) => {
    expect(e2eDatabaseUrl({ E2E_DATABASE_URL: url })).toBe(url);
  });

  it.each<[string, Record<string, string>]>([
    ['no variable', {}],
    // Never the database the app is configured with.
    ['only DATABASE_URL', { DATABASE_URL: LOCAL }],
    ['a blank value', { E2E_DATABASE_URL: '' }],
    ['a remote host', { E2E_DATABASE_URL: 'postgresql://pos:s3cret@db.example.com:5432/pos_e2e' }],
    ['a host override', { E2E_DATABASE_URL: `${LOCAL}?host=db.example.com` }],
    ['any other parameter', { E2E_DATABASE_URL: `${LOCAL}?sslmode=require` }],
    // The developer's own data.
    ['the development database', { E2E_DATABASE_URL: 'postgresql://pos:pos@127.0.0.1:5432/pos' }],
    ['no database name', { E2E_DATABASE_URL: 'postgresql://pos:pos@127.0.0.1:5432' }],
    ['another protocol', { E2E_DATABASE_URL: 'mysql://pos:pos@127.0.0.1:3306/pos_e2e' }],
    ['an unreadable URL', { E2E_DATABASE_URL: 'not a url' }],
  ])('refuses %s', (_, env) => {
    expect(() => e2eDatabaseUrl(env)).toThrow(/E2E_DATABASE_URL/);
  });

  it('keeps the password out of the message', () => {
    const url = 'postgresql://pos:s3cret@db.example.com:5432/pos_e2e';

    let thrown = '';
    try {
      e2eDatabaseUrl({ E2E_DATABASE_URL: url });
    } catch (error) {
      thrown = String(error);
    }

    expect(thrown).toContain('E2E_DATABASE_URL');
    expect(thrown).not.toContain('s3cret');
  });
});
