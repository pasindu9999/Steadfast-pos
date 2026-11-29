import { describe, expect, it } from 'vitest';

import { parseEnv } from './env.js';

const DATABASE_URL = 'postgresql://pos:s3cret@127.0.0.1:5432/pos';
const ADMIN_JWT_SECRET = 'a-secret-of-at-least-thirty-two-characters';

describe('parseEnv', () => {
  it('leaves error reporting off unless a Sentry DSN is set', () => {
    expect(parseEnv({ DATABASE_URL }).SENTRY_DSN).toBeUndefined();
    expect(parseEnv({ DATABASE_URL, SENTRY_DSN: '' }).SENTRY_DSN).toBeUndefined();
  });

  it('reads a Sentry DSN', () => {
    const SENTRY_DSN = 'https://abc123@errors.example.com/7';

    expect(parseEnv({ DATABASE_URL, SENTRY_DSN }).SENTRY_DSN).toBe(SENTRY_DSN);
  });

  it('refuses a malformed Sentry DSN without repeating it', () => {
    const parse = () => parseEnv({ DATABASE_URL, SENTRY_DSN: 'http://s3cret@example.com/7' });

    expect(parse).toThrow(/SENTRY_DSN/);
    expect(parse).not.toThrow(/s3cret/);
  });

  it('applies defaults for development', () => {
    expect(parseEnv({ DATABASE_URL })).toEqual({
      NODE_ENV: 'development',
      PORT: 3000,
      DATABASE_URL,
      CORS_ORIGINS: ['http://localhost:5173', 'http://localhost:4173'],
      LOG_LEVEL: 'info',
      TRUST_PROXY_HOPS: 0,
      RATE_LIMIT_PER_MINUTE: 120,
      ENROL_RATE_LIMIT_PER_MINUTE: 10,
      DEMO_MODE: false,
      ADMIN_JWT_SECRET: expect.any(String) as string,
    });
  });

  it('makes a new admin secret for each run when none is set outside production', () => {
    const [first, second] = [1, 2].map(() => parseEnv({ DATABASE_URL }).ADMIN_JWT_SECRET);

    expect(first!.length).toBeGreaterThanOrEqual(32);
    expect(second).not.toBe(first);
  });

  it('reads and converts every value', () => {
    expect(
      parseEnv({
        NODE_ENV: 'production',
        PORT: '8080',
        DATABASE_URL,
        CORS_ORIGINS: ' https://pos.example.com , http://localhost:5173,',
        LOG_LEVEL: 'warn',
        TRUST_PROXY_HOPS: '1',
        RATE_LIMIT_PER_MINUTE: '300',
        ENROL_RATE_LIMIT_PER_MINUTE: '5',
        DEMO_MODE: 'true',
        ADMIN_JWT_SECRET,
        UNRELATED: 'ignored',
      }),
    ).toEqual({
      NODE_ENV: 'production',
      PORT: 8080,
      DATABASE_URL,
      CORS_ORIGINS: ['https://pos.example.com', 'http://localhost:5173'],
      LOG_LEVEL: 'warn',
      TRUST_PROXY_HOPS: 1,
      RATE_LIMIT_PER_MINUTE: 300,
      ENROL_RATE_LIMIT_PER_MINUTE: 5,
      DEMO_MODE: true,
      ADMIN_JWT_SECRET,
    });
  });

  it.each(['false', ''])('keeps demo mode off for DEMO_MODE=%o', (DEMO_MODE) => {
    expect(parseEnv({ DATABASE_URL, DEMO_MODE }).DEMO_MODE).toBe(false);
  });

  it('treats an empty value as unset', () => {
    expect(parseEnv({ DATABASE_URL, PORT: '', CORS_ORIGINS: '' })).toMatchObject({ PORT: 3000 });
  });

  it.each([
    ['DATABASE_URL', {}],
    ['DATABASE_URL', { DATABASE_URL: 'mysql://pos:s3cret@localhost/pos' }],
    ['DATABASE_URL', { DATABASE_URL: 'not a url' }],
    ['PORT', { DATABASE_URL, PORT: 'abc' }],
    ['PORT', { DATABASE_URL, PORT: '70000' }],
    ['PORT', { DATABASE_URL, PORT: '-1' }],
    ['NODE_ENV', { DATABASE_URL, NODE_ENV: 'staging' }],
    ['LOG_LEVEL', { DATABASE_URL, LOG_LEVEL: 'loud' }],
    ['CORS_ORIGINS', { DATABASE_URL, CORS_ORIGINS: '*' }],
    ['CORS_ORIGINS', { DATABASE_URL, CORS_ORIGINS: 'https://pos.example.com/' }],
    ['CORS_ORIGINS', { DATABASE_URL, CORS_ORIGINS: 'pos.example.com' }],
    ['CORS_ORIGINS', { DATABASE_URL, CORS_ORIGINS: ' , ' }],
    ['CORS_ORIGINS', { DATABASE_URL, NODE_ENV: 'production' }],
    ['RATE_LIMIT_PER_MINUTE', { DATABASE_URL, RATE_LIMIT_PER_MINUTE: '0' }],
    ['ENROL_RATE_LIMIT_PER_MINUTE', { DATABASE_URL, ENROL_RATE_LIMIT_PER_MINUTE: '1.5' }],
    ['TRUST_PROXY_HOPS', { DATABASE_URL, TRUST_PROXY_HOPS: 'true' }],
    ['DEMO_MODE', { DATABASE_URL, DEMO_MODE: 'yes' }],
    ['DEMO_MODE', { DATABASE_URL, DEMO_MODE: '1' }],
    ['ADMIN_JWT_SECRET', { DATABASE_URL, ADMIN_JWT_SECRET: 'too-short' }],
    [
      'ADMIN_JWT_SECRET',
      { DATABASE_URL, NODE_ENV: 'production', CORS_ORIGINS: 'https://pos.example.com' },
    ],
  ])('names %s when it is invalid: %o', (name, source) => {
    expect(() => parseEnv(source)).toThrow(name);
  });

  it('never repeats a short admin secret in the error', () => {
    expect(() => parseEnv({ DATABASE_URL, ADMIN_JWT_SECRET: 'hunter2' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('hunter2') as string }),
    );
  });

  it('never repeats a value in the error, which could be a secret', () => {
    expect(() => parseEnv({ DATABASE_URL: 'mysql://pos:s3cret@localhost/pos' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('s3cret') as string }),
    );
  });
});
