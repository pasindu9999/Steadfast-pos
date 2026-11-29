import type { NodeOptions } from '@sentry/nestjs';
import { scrubErrorReport } from '@pos/core';

import type { Env } from '../config/env.js';

export const ERROR_REPORTER = Symbol('ERROR_REPORTER');

/** Where unexpected errors go, besides the log (ARCH §8.1). */
export interface ErrorReporter {
  report(error: unknown): void;
}

export const SILENT_REPORTER: ErrorReporter = { report: () => undefined };

export type Transport = NonNullable<NodeOptions['transport']>;

/** Errors only: no tracing, breadcrumbs, sessions or personal data (ARCH §11). */
function sentryOptions(dsn: string, environment: string): NodeOptions {
  return {
    dsn,
    environment,
    // Nothing is hooked or collected automatically; errors arrive through `report`.
    defaultIntegrations: false,
    integrations: [],
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
      stackFrameVariables: false,
      frameContextLines: 0,
    },
    beforeBreadcrumb: () => null,
    beforeSend: (event, hint) => scrubErrorReport(event, hint.originalException),
    // The default, 'stream', adds an integration that sends trace data.
    traceLifecycle: 'static',
    sendClientReports: false,
    tracePropagationTargets: [],
    spotlight: false,
  };
}

/** The SDK is loaded and started only when `SENTRY_DSN` is set. `transport` is for tests. */
export async function createErrorReporter(env: Env, transport?: Transport): Promise<ErrorReporter> {
  if (env.SENTRY_DSN === undefined) return SILENT_REPORTER;

  const Sentry = await import('@sentry/nestjs');
  Sentry.init({
    ...sentryOptions(env.SENTRY_DSN, env.NODE_ENV),
    ...(transport === undefined ? {} : { transport }),
  });
  return { report: (error) => void Sentry.captureException(error) };
}
