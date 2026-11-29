import { seedDatabase } from '../../prisma/seed/seed.js';
import type { PrismaClient } from '../../src/generated/prisma/client.js';

/** The codes in the README, which the browser tests enrol with. */
const ENROLMENT_CODES = { T1: 'DEMO-S01-T1', T2: 'DEMO-S01-T2' };

/** Empties the database and seeds the demo shop. Destructive: see `e2eDatabaseUrl`. */
export async function resetToDemoData(prisma: PrismaClient): Promise<void> {
  // Every other table references one of these, so the cascade empties the database.
  await prisma.$executeRaw`TRUNCATE stores, categories, products CASCADE`;
  await seedDatabase(prisma, { large: false, enrolmentCodes: ENROLMENT_CODES });
}
