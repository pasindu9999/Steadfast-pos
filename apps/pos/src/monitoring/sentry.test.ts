// @vitest-environment jsdom
import * as Sentry from '@sentry/react';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { reportError, startMonitoring, type Transport } from './sentry';

const DSN = 'https://abc123@errors.example.invalid/7';

const sent: unknown[] = [];
/** Stands in for the network, and keeps everything the SDK would have sent. */
const transport: Transport = () => ({
  send: (envelope) => {
    sent.push(envelope);
    return Promise.resolve({});
  },
  flush: () => Promise.resolve(true),
});

const start = (dsn: string | undefined) => startMonitoring(dsn, 'production', transport);

async function wire() {
  await Sentry.flush(2000);
  return JSON.stringify(sent);
}

// The SDK is global to the page, so the cases without a DSN come first.
describe('till error monitoring', () => {
  beforeEach(() => {
    sent.length = 0;
  });

  afterAll(async () => {
    await Sentry.close();
  });

  it.each([undefined, '', 'not a dsn', 'http://abc123@errors.example.invalid/7'])(
    'stays off for the DSN %j',
    async (dsn) => {
      expect(start(dsn)).toBe(false);

      reportError(new Error('nobody to tell'));

      expect(Sentry.getClient()).toBeUndefined();
      expect(await wire()).toBe('[]');
    },
  );

  it('listens for uncaught errors and nothing else', () => {
    expect(start(DSN)).toBe(true);

    expect(
      Sentry.getClient()
        ?.getOptions()
        .integrations.map(({ name }) => name),
    ).toEqual(['GlobalHandlers', 'Dedupe']);
  });

  it('sends the type and location of an error, and nothing about any person', async () => {
    window.history.replaceState(null, '', '/receipt/PRIVATE-receipt');
    // What a careless addition elsewhere could put on the SDK's scope.
    Sentry.addBreadcrumb({ message: 'PRIVATE breadcrumb' });
    Sentry.setUser({ username: 'PRIVATE cashier' });
    Sentry.setExtra('cart', 'PRIVATE extra');
    console.info('PRIVATE console line');

    reportError(
      Object.assign(new RangeError('Card ending PRIVATE was refused'), { sale: 'PRIVATE' }),
    );
    const body = await wire();

    expect(sent).toHaveLength(1);
    expect(body).not.toContain('PRIVATE');
    expect(body).toContain('"type":"RangeError"');
    expect(body).toContain('sentry.test.ts');
    expect(body).toContain('"environment":"production"');
    expect(body).toContain('"infer_ip":"never"');
    expect(body).not.toContain('"request"');
  });

  it('reports an error nothing caught', async () => {
    const error = new TypeError('PRIVATE');

    window.onerror?.call(window, error.message, 'app.js', 1, 2, error);
    const body = await wire();

    expect(sent).toHaveLength(1);
    expect(body).toContain('"handled":false');
    expect(body).not.toContain('PRIVATE');
  });

  it('reports a rejected promise without the value it was rejected with', async () => {
    window.onunhandledrejection?.call(window, {
      reason: { staffName: 'PRIVATE' },
    } as unknown as PromiseRejectionEvent);
    const body = await wire();

    expect(sent).toHaveLength(1);
    expect(body).not.toMatch(/PRIVATE|staffName/);
  });
});
