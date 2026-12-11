import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { MenuItem, UserRole, Country } from '@prisma/client';
import { staticMenuItems, staticRestaurants } from '../../common/data/static-data';

@Injectable()
export class MenuRepository {
  // constructor(private prisma: PrismaService) {}

  async findByRestaurantId(
    restaurantId: string,
    userRole: UserRole,
    userCountry: Country,
  ): Promise<MenuItem[]> {
    // Using static data instead of database
    // const restaurant = await this.prisma.restaurant.findUnique({
    //   where: { id: restaurantId },
    // });
    // if (!restaurant) {
    //   return [];
    // }
    // if (userRole !== UserRole.ADMIN && restaurant.country !== userCountry) {
    //   return [];
    // }
    // return this.prisma.menuItem.findMany({
    //   where: { restaurantId },
    // });

    const restaurant = staticRestaurants.find(r => r.id === restaurantId);
    if (!restaurant) {
      return [];
    }

    // Check country access
    if (userRole !== UserRole.ADMIN && restaurant.country !== userCountry) {
      return [];
    }

    return staticMenuItems.filter(item => item.restaurantId === restaurantId);
  }

  async findById(
    id: string,
    userRole: UserRole,
    userCountry: Country,
  ): Promise<(MenuItem & { restaurant: any }) | null> {
    // Using static data instead of database
    // const menuItem = await this.prisma.menuItem.findUnique({
    //   where: { id },
    //   include: {
    //     restaurant: true,
    //   },
    // });

    const menuItem = staticMenuItems.find(item => item.id === id);
    if (!menuItem) {
      return null;
    }

    const restaurant = staticRestaurants.find(r => r.id === menuItem.restaurantId);
    if (!restaurant) {
      return null;
    }

    // Check country access
    if (userRole !== UserRole.ADMIN && restaurant.country !== userCountry) {
      return null;
    }

    return {
      ...menuItem,
      restaurant,
    };
  }
}
