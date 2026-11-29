/** Creates the browser tests' database if it is missing and applies the migrations. */
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { e2eDatabaseUrl } from './e2e/target.js';

const databaseUrl = e2eDatabaseUrl(process.env);
const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');

const { status } = spawnSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
  // This file runs compiled, from `dist-seed/scripts`.
  cwd: fileURLToPath(new URL('../..', import.meta.url)),
  // Both, so a developer's `.env` can't send the migrations anywhere else.
  env: { ...process.env, DATABASE_URL: databaseUrl, DIRECT_URL: databaseUrl },
  stdio: 'inherit',
});
process.exitCode = status ?? 1;
