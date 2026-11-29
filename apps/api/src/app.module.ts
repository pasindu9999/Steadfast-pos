import { type DynamicModule, Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { LoggerModule } from 'nestjs-pino';
import type { DestinationStream } from 'pino';

import { ApiExceptionFilter } from './common/api-exception.filter.js';
import { loggerOptions } from './common/logger.js';
import { rateLimitOptions } from './common/rate-limit.js';
import { ConfigModule } from './config/config.module.js';
import type { Env } from './config/env.js';
import { DatabaseModule } from './database/database.module.js';
import { AdminModule } from './modules/admin/admin.module.js';
import { CatalogModule } from './modules/catalog/catalog.module.js';
import { HealthModule } from './modules/health/health.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { ReceiptsModule } from './modules/receipts/receipts.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { SyncModule } from './modules/sync/sync.module.js';
import { TerminalsModule } from './modules/terminals/terminals.module.js';
import {
  ERROR_REPORTER,
  type ErrorReporter,
  SILENT_REPORTER,
} from './monitoring/error-reporter.js';

@Module({})
export class AppModule {
  static register(
    env: Env,
    logDestination?: DestinationStream,
    reporter: ErrorReporter = SILENT_REPORTER,
  ): DynamicModule {
    return {
      module: AppModule,
      imports: [
        ConfigModule.register(env),
        LoggerModule.forRoot(loggerOptions(env, logDestination)),
        ThrottlerModule.forRoot(rateLimitOptions(env)),
        DatabaseModule,
        HealthModule,
        TerminalsModule,
        SyncModule,
        ReceiptsModule,
        AdminModule,
        CatalogModule,
        InventoryModule,
        ReportsModule,
      ],
      providers: [
        { provide: ERROR_REPORTER, useValue: reporter },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_FILTER, useClass: ApiExceptionFilter },
      ],
    };
  }
}
