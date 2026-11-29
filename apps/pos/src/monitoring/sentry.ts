import {
  type BrowserOptions,
  captureException,
  dedupeIntegration,
  globalHandlersIntegration,
  init,
} from '@sentry/react';
import { isMonitoringDsn, scrubErrorReport } from '@pos/core';

export type Transport = NonNullable<BrowserOptions['transport']>;

/** Errors only: no tracing, breadcrumbs, sessions, replay or personal data (ARCH §11). */
function sentryOptions(dsn: string, environment: string): BrowserOptions {
  return {
    dsn,
    environment,
    // The defaults would record clicks, console lines, requests, addresses and sessions.
    defaultIntegrations: false,
    integrations: [globalHandlersIntegration(), dedupeIntegration()],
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
  };
}

/**
 * Starts error monitoring when the build has a DSN (`VITE_SENTRY_DSN`), and reports whether it did.
 * Sending happens after an error, never as part of a sale; offline, the report is lost.
 * `transport` is for tests.
 */
export function startMonitoring(
  dsn: string | undefined,
  environment: string,
  transport?: Transport,
): boolean {
  if (dsn === undefined || !isMonitoringDsn(dsn)) return false;
  init({
    ...sentryOptions(dsn, environment),
    ...(transport === undefined ? {} : { transport }),
  });
  return true;
}

/** Does nothing unless monitoring was started. */
export function reportError(error: unknown): void {
  captureException(error);
}
