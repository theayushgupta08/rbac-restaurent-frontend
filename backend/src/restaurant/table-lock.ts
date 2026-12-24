import { Prisma } from '@prisma/client';

/** Serializes ordering, status changes and settlement for one table. */
export async function lockTable(tx: Prisma.TransactionClient, tableId: string) {
  await tx.$queryRaw`SELECT "id" FROM "restaurant_tables" WHERE "id" = ${tableId} FOR UPDATE`;
}
