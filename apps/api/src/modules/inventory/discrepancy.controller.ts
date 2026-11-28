import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import {
  type ResolveDiscrepancyRequest,
  resolveDiscrepancyRequestSchema,
  uuidSchema,
} from '@pos/core';

import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AdminAuthGuard, type AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { CurrentAdmin } from '../admin/current-admin.decorator.js';
import { DiscrepancyService } from './discrepancy.service.js';

@Controller('admin/discrepancies')
@UseGuards(AdminAuthGuard)
export class DiscrepancyController {
  constructor(private readonly discrepancies: DiscrepancyService) {}

  @Get()
  list(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.discrepancies.listOpen(admin.storeId);
  }

  @Patch(':id')
  resolve(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', new ZodValidationPipe(uuidSchema)) id: string,
    @Body(new ZodValidationPipe(resolveDiscrepancyRequestSchema)) body: ResolveDiscrepancyRequest,
  ) {
    return this.discrepancies.resolve(admin, id, body);
  }
}
