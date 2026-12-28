import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { env } from './env.js';

const globalForPrisma = globalThis;

function createPrismaBundle() {
  const pool = new pg.Pool({
    connectionString: env.DATABASE_URL,
  });
  const adapter = new PrismaPg(pool);

  return {
    pool,
    client: new PrismaClient({
      adapter,
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    }),
  };
}

if (!globalForPrisma.__edvancePrismaBundle) {
  globalForPrisma.__edvancePrismaBundle = createPrismaBundle();
}

export const prisma = globalForPrisma.__edvancePrismaBundle.client;
export const pgPool = globalForPrisma.__edvancePrismaBundle.pool;

export async function disconnectPrisma() {
  await prisma.$disconnect();
  await pgPool.end();
}
