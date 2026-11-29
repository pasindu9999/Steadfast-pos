import { randomBytes } from 'node:crypto';
import { isMonitoringDsn } from '@pos/core';
import { z } from 'zod';

const DEVELOPMENT_ORIGINS = ['http://localhost:5173', 'http://localhost:4173'];

function isOrigin(value: string): boolean {
  const url = URL.parse(value);
  return url !== null && /^https?:$/.test(url.protocol) && url.origin === value;
}

const originList = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter((origin) => origin !== ''),
  )
  .pipe(
    z.array(z.string().refine(isOrigin, 'not an origin such as https://pos.example.com')).min(1),
  );

const wholeNumber = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: wholeNumber(0, 65_535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    /** Comma-separated list of POS origins allowed to call the API (ARCH §11). */
    CORS_ORIGINS: originList.optional(),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    /** Number of reverse proxies in front of the API, so rate limits see the real client. */
    TRUST_PROXY_HOPS: wholeNumber(0, 10).default(0),
    RATE_LIMIT_PER_MINUTE: wholeNumber(1, 1_000_000).default(120),
    ENROL_RATE_LIMIT_PER_MINUTE: wholeNumber(1, 1_000_000).default(10),
    /** Lets the demo terminals' enrolment codes be used again and again (ARCH §11). */
    DEMO_MODE: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    /** Signs back-office tokens (ARCH §11). */
    ADMIN_JWT_SECRET: z.string().min(32).optional(),
    /** Sends unexpected errors to Sentry; off while unset (ARCH §8.1). */
    SENTRY_DSN: z.string().refine(isMonitoringDsn, 'not a Sentry DSN').optional(),
  })
  .transform((env, context) => {
    if (env.NODE_ENV === 'production') {
      for (const name of ['CORS_ORIGINS', 'ADMIN_JWT_SECRET'] as const) {
        if (env[name] === undefined) {
          context.addIssue({ code: 'custom', path: [name], message: 'required in production' });
        }
      }
      if (context.issues.length > 0) return z.NEVER;
    }
    return {
      ...env,
      CORS_ORIGINS: env.CORS_ORIGINS ?? DEVELOPMENT_ORIGINS,
      // Outside production, a secret for this run only: sign-ins end with a restart.
      ADMIN_JWT_SECRET: env.ADMIN_JWT_SECRET ?? randomBytes(48).toString('base64url'),
    };
  });

export type Env = z.infer<typeof envSchema>;

/** The error lists variable names and rules, never values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const set = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ''));
  const result = envSchema.safeParse(set);
  if (!result.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
