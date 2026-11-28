import { Module } from '@nestjs/common';

import { AdminModule } from '../admin/admin.module.js';
import { ReceiveStockService } from './receive-stock.service.js';
import { StockController } from './stock.controller.js';

@Module({
  imports: [AdminModule],
  controllers: [StockController],
  providers: [ReceiveStockService],
})
export class InventoryModule {}
