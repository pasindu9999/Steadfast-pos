/** The back-office token (ARCH §11). It opens `/v1/admin/*` and nothing else. */
import type { JwtModuleOptions } from '@nestjs/jwt';
import { uuidSchema } from '@pos/core';
import { z } from 'zod';

export const ADMIN_TOKEN_LIFETIME_SECONDS = 30 * 60;
/** The roles allowed into the back office. */
export const ADMIN_ROLES = ['manager', 'owner'] as const;

const AUDIENCE = 'pos-admin';
const ISSUER = 'pos-api';

export const adminClaimsSchema = z.object({
  /** The staff member. */
  sub: uuidSchema,
  storeId: uuidSchema,
});

export function adminJwtOptions(secret: string): JwtModuleOptions {
  return {
    secret,
    signOptions: {
      algorithm: 'HS256',
      audience: AUDIENCE,
      issuer: ISSUER,
      expiresIn: ADMIN_TOKEN_LIFETIME_SECONDS,
    },
    // Naming the algorithm refuses unsigned tokens and any other kind.
    verifyOptions: { algorithms: ['HS256'], audience: AUDIENCE, issuer: ISSUER },
  };
}
