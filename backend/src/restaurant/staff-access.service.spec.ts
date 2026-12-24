import { ForbiddenException } from '@nestjs/common';
import { StaffRole } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { StaffAccessService } from './staff-access.service';

describe('StaffAccessService', () => {
  const findFirst = jest.fn();
  const service = new StaffAccessService({
    restaurantStaff: { findFirst },
  } as unknown as PrismaService);

  beforeEach(() => {
    findFirst.mockReset();
  });

  it('scopes access to an active membership in the requested restaurant and roles', async () => {
    const membership = { role: StaffRole.KITCHEN };
    findFirst.mockResolvedValue(membership);

    await expect(
      service.requireMembership('user-1', 'restaurant-1', [
        StaffRole.OWNER_ADMIN,
        StaffRole.KITCHEN,
      ]),
    ).resolves.toBe(membership);
    expect(findFirst).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        restaurantId: 'restaurant-1',
        isActive: true,
        restaurant: { isActive: true },
        role: { in: [StaffRole.OWNER_ADMIN, StaffRole.KITCHEN] },
      },
      include: { restaurant: true },
    });
  });

  it('denies access when no matching membership exists', async () => {
    findFirst.mockResolvedValue(null);

    await expect(
      service.requireMembership('user-1', 'restaurant-1', [StaffRole.CASHIER]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
