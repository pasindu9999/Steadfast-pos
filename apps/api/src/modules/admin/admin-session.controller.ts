import { Body, Controller, Header, HttpCode, Ip, Post } from '@nestjs/common';
import { type AdminLoginRequest, adminLoginRequestSchema } from '@pos/core';

import { StrictRateLimit } from '../../common/rate-limit.js';
import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AdminSessionService } from './admin-session.service.js';

@Controller('admin/session')
export class AdminSessionController {
  constructor(private readonly sessions: AdminSessionService) {}

  @Post()
  @HttpCode(200)
  @StrictRateLimit()
  @Header('Cache-Control', 'no-store')
  signIn(
    @Body(new ZodValidationPipe(adminLoginRequestSchema)) request: AdminLoginRequest,
    @Ip() client: string,
  ) {
    return this.sessions.signIn(request, client);
  }
}
