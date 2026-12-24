import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/** Turns a unique-constraint violation into a readable 409. */
export async function orConflict<T>(
  work: Promise<T>,
  message: string,
): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(message);
    }
    throw error;
  }
}
