import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { type AdminDailySalesQuery, adminDailySalesQuerySchema } from '@pos/core';

import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AdminAuthGuard, type AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { CurrentAdmin } from '../admin/current-admin.decorator.js';
import { DailySalesService } from './daily-sales.service.js';
import { SyncIssuesService } from './sync-issues.service.js';

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class ReportsController {
  constructor(
    private readonly issues: SyncIssuesService,
    private readonly sales: DailySalesService,
  ) {}

  @Get('sync/issues')
  syncIssues(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.issues.list(admin.storeId);
  }

  @Get('sales/today')
  today(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Query(new ZodValidationPipe(adminDailySalesQuerySchema)) { date }: AdminDailySalesQuery,
  ) {
    return this.sales.day(admin.storeId, date);
  }
}
