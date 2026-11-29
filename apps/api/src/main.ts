import { existsSync } from 'node:fs';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';

import { AppModule } from './app.module.js';
import { APP_OPTIONS, configureApp } from './app.setup.js';
import { parseEnv } from './config/env.js';
import { createErrorReporter } from './monitoring/error-reporter.js';

if (existsSync('.env')) {
  process.loadEnvFile();
}
const env = parseEnv(process.env);

const reporter = await createErrorReporter(env);
const app = await NestFactory.create<NestExpressApplication>(
  AppModule.register(env, undefined, reporter),
  APP_OPTIONS,
);
configureApp(app, env);
if (env.SENTRY_DSN !== undefined) new Logger('Monitoring').log('Error reporting is on');
await app.listen(env.PORT);
