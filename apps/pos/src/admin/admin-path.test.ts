import { describe, expect, it } from 'vitest';

import { isAdminPath } from './admin-path';

describe('isAdminPath', () => {
  it.each(['/admin', '/admin/', '/admin/products/1', '/Admin'])('takes %s', (path) => {
    expect(isAdminPath(path)).toBe(true);
  });

  it.each(['/', '/returns', '/administrator', '/receipt/admin'])(
    'leaves %s to the till',
    (path) => {
      expect(isAdminPath(path)).toBe(false);
    },
  );
});
