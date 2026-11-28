import { Module } from '@nestjs/common';

import { AdminModule } from '../admin/admin.module.js';
import { AdminCatalogController } from './admin-catalog.controller.js';
import { AdminCatalogService } from './admin-catalog.service.js';

@Module({
  imports: [AdminModule],
  controllers: [AdminCatalogController],
  providers: [AdminCatalogService],
})
export class CatalogModule {}
