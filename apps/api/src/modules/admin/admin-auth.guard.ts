import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

import { ApiException } from '../../common/api-exception.js';
import { PrismaService } from '../../database/prisma.service.js';
import { adminClaimsSchema, ADMIN_ROLES } from './admin-token.js';

export interface AuthenticatedAdmin {
  staffId: string;
  storeId: string;
}

export interface AdminRequest {
  headers: { authorization?: string };
  admin?: AuthenticatedAdmin;
}

interface HeaderResponse {
  setHeader(name: string, value: string): void;
}

const BEARER = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/i;

/** Lets in a signed-in manager or owner, for their own store only (ARCH §11). */
@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AdminRequest>();
    // Nothing from the back office is kept by a browser or a proxy.
    http.getResponse<HeaderResponse>().setHeader('Cache-Control', 'no-store');

    const claims = await this.claims(BEARER.exec(request.headers.authorization ?? '')?.[1]);
    // Read on every request, so that a leaver is out at once, token or not.
    const staff =
      claims &&
      (await this.prisma.staff.findFirst({
        where: {
          id: claims.sub,
          storeId: claims.storeId,
          isActive: true,
          role: { in: [...ADMIN_ROLES] },
        },
        select: { id: true, storeId: true },
      }));
    if (!staff) {
      throw new ApiException(401, 'UNAUTHORIZED', 'Sign in to the back office');
    }

    request.admin = { staffId: staff.id, storeId: staff.storeId };
    return true;
  }

  private async claims(token: string | undefined) {
    if (token === undefined) return null;
    try {
      const payload = await this.jwt.verifyAsync<object>(token);
      return adminClaimsSchema.safeParse(payload).data ?? null;
    } catch {
      return null;
    }
  }
}
