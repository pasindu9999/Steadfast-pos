import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AdminRequest } from './admin-auth.guard.js';

/** The manager or owner that `AdminAuthGuard` authenticated. */
export const CurrentAdmin = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AdminRequest>().admin,
);
