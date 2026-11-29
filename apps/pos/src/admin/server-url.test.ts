import { describe, expect, it } from 'vitest';

import { readyDb } from '../test/checkout-fixtures';
import { createTestDb } from '../test/test-db';
import { defaultServerUrl } from './server-url';

describe('defaultServerUrl', () => {
  it('is the address the app was built for on a device with no till', async () => {
    expect(await defaultServerUrl(createTestDb(), 'https://built.test')).toBe('https://built.test');
  });

  it('is the till’s own server once the device is enrolled', async () => {
    const database = await readyDb();
    await database.settings.put({ key: 'apiUrl', value: 'https://till.test' });

    expect(await defaultServerUrl(database, 'https://built.test')).toBe('https://till.test');
  });
});
