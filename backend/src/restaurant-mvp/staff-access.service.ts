import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma/prisma.service';
import { StaffRole } from '@prisma/client';

@Injectable()
export class StaffAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async requireMembership(
    userId: string,
    restaurantId: string,
    roles?: StaffRole[],
  ) {
    const membership = await this.prisma.restaurantStaff.findFirst({
      where: {
        userId,
        restaurantId,
        isActive: true,
        restaurant: { isActive: true },
        ...(roles ? { role: { in: roles } } : {}),
      },
      include: { restaurant: true },
    });

    if (!membership) {
      throw new ForbiddenException('You do not have access to this restaurant');
    }

    return membership;
  }
}
