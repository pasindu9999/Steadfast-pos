/** Run before each browser test that uses the real API. */
import { createPrismaClient } from '../src/database/prisma-client.js';
import { resetToDemoData } from './e2e/reset.js';
import { e2eDatabaseUrl } from './e2e/target.js';

const prisma = createPrismaClient(e2eDatabaseUrl(process.env));
try {
  await resetToDemoData(prisma);
} finally {
  await prisma.$disconnect();
}
