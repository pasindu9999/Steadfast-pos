import { Module } from '@nestjs/common';

import { AdminModule } from '../admin/admin.module.js';
import { DailySalesService } from './daily-sales.service.js';
import { ReportsController } from './reports.controller.js';
import { SyncIssuesService } from './sync-issues.service.js';

@Module({
  imports: [AdminModule],
  controllers: [ReportsController],
  providers: [DailySalesService, SyncIssuesService],
})
export class ReportsModule {}
