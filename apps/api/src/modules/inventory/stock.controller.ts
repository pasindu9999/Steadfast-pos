import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { type ReceiveStockRequest, receiveStockRequestSchema } from '@pos/core';

import { ZodValidationPipe } from '../../common/zod-validation.pipe.js';
import { AdminAuthGuard, type AuthenticatedAdmin } from '../admin/admin-auth.guard.js';
import { CurrentAdmin } from '../admin/current-admin.decorator.js';
import { ReceiveStockService } from './receive-stock.service.js';

@Controller('admin/stock')
@UseGuards(AdminAuthGuard)
export class StockController {
  constructor(private readonly deliveries: ReceiveStockService) {}

  @Post('receive')
  @HttpCode(200)
  receive(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body(new ZodValidationPipe(receiveStockRequestSchema)) body: ReceiveStockRequest,
  ) {
    return this.deliveries.receive(admin, body);
  }
}
