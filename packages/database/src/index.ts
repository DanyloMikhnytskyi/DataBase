import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

/**
 * Застосунок підключається до бази через APP_DATABASE_URL — роль tgtg_app
 * з мінімальними правами (див. packages/database/sql/roles.sql).
 * Якщо змінну не задано, використовується DATABASE_URL (власник схеми).
 */
const databaseUrl = process.env.APP_DATABASE_URL || process.env.DATABASE_URL;

export const prisma =
  globalThis.prismaGlobal ??
  new PrismaClient({
    datasourceUrl: databaseUrl,
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'error', 'warn']
        : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

export * from '@prisma/client';
export { hashPassword, verifyPassword } from './password';
export { warsawToday } from './time';
