import { Module } from '@nestjs/common';

import { AdminModule } from '../admin/admin.module.js';
import { DiscrepancyController } from './discrepancy.controller.js';
import { DiscrepancyService } from './discrepancy.service.js';
import { ReceiveStockService } from './receive-stock.service.js';
import { StockController } from './stock.controller.js';

@Module({
  imports: [AdminModule],
  controllers: [StockController, DiscrepancyController],
  providers: [ReceiveStockService, DiscrepancyService],
})
export class InventoryModule {}
