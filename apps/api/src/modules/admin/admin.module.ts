import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { ENV } from '../../config/config.module.js';
import type { Env } from '../../config/env.js';
import { AdminAuthGuard } from './admin-auth.guard.js';
import { AdminSessionController } from './admin-session.controller.js';
import { AdminSessionService } from './admin-session.service.js';
import { adminJwtOptions } from './admin-token.js';
import { LoginLockout } from './login-lockout.js';

/** Back-office sign-in. Modules with `/admin` routes import it for the guard. */
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ENV],
      useFactory: (env: Env) => adminJwtOptions(env.ADMIN_JWT_SECRET),
    }),
  ],
  controllers: [AdminSessionController],
  providers: [
    AdminSessionService,
    AdminAuthGuard,
    { provide: LoginLockout, useFactory: () => new LoginLockout() },
  ],
  exports: [AdminAuthGuard, JwtModule],
})
export class AdminModule {}
