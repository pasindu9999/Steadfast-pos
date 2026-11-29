import { type ArgumentsHost, Logger, NotFoundException } from '@nestjs/common';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { ApiExceptionFilter } from './api-exception.filter.js';
import { ApiException } from './api-exception.js';

function catchWith(exception: unknown) {
  const report = vi.fn();
  let status = 0;
  const response = {
    status(code: number) {
      status = code;
      return { json: () => undefined };
    },
  };
  const host = { switchToHttp: () => ({ getResponse: () => response }) };
  new ApiExceptionFilter({ report }).catch(exception, host as unknown as ArgumentsHost);
  return { status, report };
}

describe('ApiExceptionFilter', () => {
  beforeAll(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  it.each([
    ['an unexpected error', new Error('database gone'), 500],
    ['a thrown value that is not an error', 'oops', 500],
    ['an API error of its own', new ApiException(503, 'INTERNAL_ERROR', 'Unavailable'), 503],
  ])('reports %s', (_label, exception, expected) => {
    const { status, report } = catchWith(exception);

    expect(status).toBe(expected);
    expect(report).toHaveBeenCalledExactlyOnceWith(exception);
  });

  it.each([
    ['a refused sign-in', new ApiException(401, 'UNAUTHORIZED', 'No')],
    ['a sequence gap', new ApiException(409, 'SEQ_GAP', 'Expected seq 2')],
    ['an unknown route', new NotFoundException()],
    ['a body that is too large', Object.assign(new Error('too large'), { status: 413 })],
  ])('does not report %s', (_label, exception) => {
    expect(catchWith(exception).report).not.toHaveBeenCalled();
  });
});
