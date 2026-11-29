import * as Sentry from '@sentry/nestjs';
import { afterAll, describe, expect, it } from 'vitest';

import { parseEnv } from '../config/env.js';
import { createErrorReporter, SILENT_REPORTER, type Transport } from './error-reporter.js';

const DATABASE_URL = 'postgresql://pos:pos@127.0.0.1:5432/pos';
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

const processListeners = () => [
  process.listenerCount('uncaughtException'),
  process.listenerCount('unhandledRejection'),
];

// The SDK is global to the process, so the case without a DSN comes first.
describe('error reporting', () => {
  afterAll(async () => {
    await Sentry.close();
  });

  it('does not start the SDK without a DSN', async () => {
    const reporter = await createErrorReporter(parseEnv({ DATABASE_URL }), transport);

    reporter.report(new Error('nobody to tell'));

    expect(reporter).toBe(SILENT_REPORTER);
    expect(Sentry.getClient()).toBeUndefined();
    expect(sent).toEqual([]);
  });

  it('adds no handlers or default integrations when a DSN is set', async () => {
    const before = processListeners();

    await createErrorReporter(parseEnv({ DATABASE_URL, SENTRY_DSN: DSN }), transport);

    expect(processListeners()).toEqual(before);
    expect(Sentry.getClient()?.getOptions().integrations).toEqual([]);
  });

  it('sends the type, code and location of an error, and nothing about any person', async () => {
    const reporter = await createErrorReporter(
      parseEnv({ DATABASE_URL, SENTRY_DSN: DSN }),
      transport,
    );
    // What a careless addition elsewhere could put on the SDK's scope.
    Sentry.addBreadcrumb({ message: 'PRIVATE breadcrumb' });
    Sentry.setUser({ username: 'PRIVATE user' });
    Sentry.setExtra('body', 'PRIVATE extra');
    Sentry.setTag('cashier', 'PRIVATE tag');
    sent.length = 0;

    const cause = new Error('PRIVATE cause');
    reporter.report(
      Object.assign(new TypeError('Key (name)=(PRIVATE Citizen) already exists', { cause }), {
        code: '23505',
        detail: 'PRIVATE detail',
      }),
    );
    await Sentry.flush(2000);

    expect(sent).toHaveLength(1);
    const wire = JSON.stringify(sent);
    expect(wire).not.toContain('PRIVATE');
    expect(wire).toContain('"type":"TypeError"');
    expect(wire).toContain('"error_code":"23505"');
    expect(wire).toContain('error-reporter.test.ts');
    expect(wire).toContain('"environment":"development"');
    expect(wire).toContain('"infer_ip":"never"');
    expect(wire).not.toContain('server_name');
  });

  it('keeps the text of a thrown value that is not an error to itself', async () => {
    const reporter = await createErrorReporter(
      parseEnv({ DATABASE_URL, SENTRY_DSN: DSN }),
      transport,
    );
    sent.length = 0;

    reporter.report('PRIVATE thrown text');
    reporter.report({ staffName: 'PRIVATE name' });
    await Sentry.flush(2000);

    expect(sent).toHaveLength(2);
    expect(JSON.stringify(sent)).not.toMatch(/PRIVATE|staffName/);
  });
});
