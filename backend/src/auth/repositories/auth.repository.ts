import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

@Injectable()
export class AuthRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({
      where: { email },
      include: {
        staffMemberships: {
          where: { isActive: true },
          include: {
            restaurant: { select: { id: true, name: true, isActive: true } },
          },
        },
      },
    });
  }

  async findById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        staffMemberships: {
          where: { isActive: true },
          include: {
            restaurant: { select: { id: true, name: true, isActive: true } },
          },
        },
      },
    });
  }
}
