import { Injectable, Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  type AdminLoginRequest,
  type AdminSessionResponse,
  type StaffRole,
  verifyPin,
} from '@pos/core';

import { ApiException } from '../../common/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { ADMIN_ROLES } from './admin-token.js';
import { LoginLockout } from './login-lockout.js';

@Injectable()
export class AdminSessionService {
  private readonly logger = new Logger(AdminSessionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly lockout: LoginLockout,
  ) {}

  /** A store code and a manager's or owner's PIN, for a short-lived token (ARCH §11). */
  async signIn(
    { storeCode, pin }: AdminLoginRequest,
    client: string,
  ): Promise<AdminSessionResponse> {
    const wait = this.lockout.begin(storeCode, client);
    if (wait !== null) {
      throw new ApiException(429, 'LOGIN_LOCKED', 'Too many attempts. Wait and try again.', {
        retryAfterSeconds: Math.ceil(wait / 1000),
      });
    }

    const candidates = await this.prisma.staff.findMany({
      where: { isActive: true, role: { in: [...ADMIN_ROLES] }, store: { code: storeCode } },
      include: { store: true },
    });
    const checked = await Promise.all(
      candidates.map(async (staff) => ((await verifyPin(pin, staff.pinHash)) ? staff : null)),
    );
    const matches = checked.filter((staff) => staff !== null);
    const [staff] = matches;
    // A shared PIN can't say who is signing in, and stock adjustments are recorded by name.
    if (!staff || matches.length > 1) {
      this.logger.warn({
        msg: 'admin sign-in refused',
        sharedBy: matches.length > 1 ? matches.map(({ id }) => id) : undefined,
      });
      throw new ApiException(401, 'INVALID_CREDENTIALS', 'The store code or PIN is not right');
    }
    this.lockout.succeeded(storeCode, client);

    const token = await this.jwt.signAsync({ storeId: staff.storeId }, { subject: staff.id });
    const { exp } = this.jwt.decode<{ exp: number }>(token);
    this.logger.log({ msg: 'admin signed in', staffId: staff.id });
    const { code, name, timezone, currency } = staff.store;
    return {
      token,
      expiresAt: new Date(exp * 1000).toISOString(),
      staff: { id: staff.id, name: staff.name, role: staff.role as StaffRole },
      store: { code, name, timezone, currency },
    };
  }
}
