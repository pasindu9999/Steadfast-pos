import { describe, expect, it } from 'vitest';

import { isMonitoringDsn, scrubErrorReport } from './monitoring.js';

describe('isMonitoringDsn', () => {
  it.each([
    'https://abc123@o4500.ingest.us.sentry.io/4501',
    'https://abc123@errors.example.com:8443/sentry/7',
  ])('accepts %s', (dsn) => {
    expect(isMonitoringDsn(dsn)).toBe(true);
  });

  it.each([
    '',
    'not a dsn',
    'http://abc123@errors.example.com/7',
    'https://errors.example.com/7',
    'https://abc123@errors.example.com',
    'https://abc123@errors.example.com/project',
    'https://abc123@errors.example.com/7?extra=1',
    ' https://abc123@errors.example.com/7',
  ])('refuses %j', (dsn) => {
    expect(isMonitoringDsn(dsn)).toBe(false);
  });
});

/** What an SDK might attach to an event. Everything marked PRIVATE must not survive. */
const fullEvent = () => ({
  event_id: 'e1',
  timestamp: 1_790_000_000,
  platform: 'javascript',
  level: 'error',
  environment: 'production',
  release: 'r1',
  sdk: { name: 'sentry.javascript.react', version: '11.20.0', settings: { infer_ip: 'auto' } },
  message: 'PRIVATE message',
  logentry: { message: 'PRIVATE logentry' },
  transaction: '/receipt/PRIVATE',
  server_name: 'PRIVATE-host',
  user: { id: 'PRIVATE', ip_address: '203.0.113.9' },
  request: {
    url: 'https://till.example.com/PRIVATE',
    headers: { authorization: 'Bearer PRIVATE' },
    data: { staffName: 'PRIVATE' },
  },
  breadcrumbs: [{ message: 'PRIVATE breadcrumb' }],
  contexts: { device: { name: 'PRIVATE' } },
  extra: { body: 'PRIVATE' },
  tags: { cashier: 'PRIVATE' },
  modules: { PRIVATE: '1' },
  fingerprint: ['PRIVATE'],
  exception: {
    values: [
      {
        type: 'TypeError',
        value: 'PRIVATE value quoted in an error message',
        module: 'PRIVATE',
        mechanism: { type: 'generic', handled: false, data: { body: 'PRIVATE' } },
        stacktrace: {
          frames: [
            {
              filename: 'https://till.example.com/assets/index-abc.js?token=PRIVATE#PRIVATE',
              abs_path: 'https://till.example.com/PRIVATE',
              function: 'commitSale',
              lineno: 12,
              colno: 34,
              in_app: true,
              vars: { pin: 'PRIVATE' },
              context_line: 'PRIVATE source',
              pre_context: ['PRIVATE'],
              post_context: ['PRIVATE'],
            },
          ],
        },
      },
    ],
  },
});

describe('scrubErrorReport', () => {
  it('keeps only the error type, the code locations and where it ran', () => {
    expect(scrubErrorReport(fullEvent())).toEqual({
      event_id: 'e1',
      timestamp: 1_790_000_000,
      platform: 'javascript',
      level: 'error',
      environment: 'production',
      release: 'r1',
      sdk: { name: 'sentry.javascript.react', version: '11.20.0', settings: { infer_ip: 'never' } },
      exception: {
        values: [
          {
            type: 'TypeError',
            mechanism: { type: 'generic', handled: false },
            stacktrace: {
              frames: [
                {
                  filename: 'https://till.example.com/assets/index-abc.js',
                  function: 'commitSale',
                  lineno: 12,
                  colno: 34,
                  in_app: true,
                },
              ],
            },
          },
        ],
      },
    });
  });

  it('lets nothing marked private through', () => {
    expect(JSON.stringify(scrubErrorReport(fullEvent()))).not.toContain('PRIVATE');
  });

  it('does not change the event it was given', () => {
    const event = fullEvent();

    scrubErrorReport(event);

    expect(event).toEqual(fullEvent());
  });

  it('adds the stable error code, such as a database one', () => {
    const error = Object.assign(new Error('PRIVATE'), { code: 'P2002' });

    expect(scrubErrorReport(fullEvent(), error)).toMatchObject({ tags: { error_code: 'P2002' } });
  });

  it.each([
    ['text', { code: 'PRIVATE words here' }],
    ['a number', { code: 22 }],
    ['too long', { code: 'A'.repeat(41) }],
    ['nothing', null],
  ])('adds no code when it is %s', (_label, error) => {
    expect(scrubErrorReport(fullEvent(), error)).not.toHaveProperty('tags');
  });

  it('replaces an error type that is not a plain name', () => {
    const event = { exception: { values: [{ type: 'Sale for Jo Citizen' }] } };

    expect(scrubErrorReport(event)).toMatchObject({ exception: { values: [{ type: 'Error' }] } });
  });

  it('survives frames and values of the wrong shape', () => {
    const event = {
      exception: { values: [null, { type: 'Error', stacktrace: { frames: 'PRIVATE' } }] },
    };

    expect(scrubErrorReport(event)).toEqual({
      sdk: { settings: { infer_ip: 'never' } },
      exception: { values: [{ type: 'Error' }, { type: 'Error' }] },
    });
  });

  it.each([
    ['a plain message', { message: 'PRIVATE' }],
    ['an empty exception list', { exception: { values: [] } }],
    ['a transaction', { type: 'transaction', exception: { values: [{ type: 'Error' }] } }],
  ])('drops %s', (_label, event) => {
    expect(scrubErrorReport(event)).toBeNull();
  });
});
