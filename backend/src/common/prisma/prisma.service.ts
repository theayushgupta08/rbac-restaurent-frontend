import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
// import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  // extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    // Database connection commented out - using static data instead
    // await this.$connect();
  }

  async onModuleDestroy() {
    // Database disconnection commented out - using static data instead
    // await this.$disconnect();
  }
}
