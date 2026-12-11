import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { Restaurant, UserRole, Country } from '@prisma/client';
import { staticRestaurants, staticMenuItems } from '../../common/data/static-data';

@Injectable()
export class RestaurantsRepository {
  // constructor(private prisma: PrismaService) {}

  async findAll(userRole: UserRole, userCountry: Country): Promise<(Restaurant & { menuItems: any[] })[]> {
    // Using static data instead of database
    // const where: any = {};
    // if (userRole !== UserRole.ADMIN) {
    //   where.country = userCountry;
    // }
    // return this.prisma.restaurant.findMany({
    //   where,
    //   include: {
    //     menuItems: true,
    //   },
    // });

    let restaurants = [...staticRestaurants];
    
    // Only filter by country if user is not ADMIN
    if (userRole !== UserRole.ADMIN) {
      restaurants = restaurants.filter(r => r.country === userCountry);
    }

    // Add menu items to each restaurant
    return restaurants.map(restaurant => ({
      ...restaurant,
      menuItems: staticMenuItems.filter(item => item.restaurantId === restaurant.id),
    }));
  }

  async findById(
    id: string,
    userRole: UserRole,
    userCountry: Country,
  ): Promise<(Restaurant & { menuItems: any[] }) | null> {
    // Using static data instead of database
    // const restaurant = await this.prisma.restaurant.findUnique({
    //   where: { id },
    //   include: {
    //     menuItems: true,
    //   },
    // });

    const restaurant = staticRestaurants.find(r => r.id === id);

    if (!restaurant) {
      return null;
    }

    // ADMIN can access all restaurants, others only their country
    if (userRole !== UserRole.ADMIN && restaurant.country !== userCountry) {
      return null;
    }

    return {
      ...restaurant,
      menuItems: staticMenuItems.filter(item => item.restaurantId === restaurant.id),
    };
  }

  async findByCountry(country: Country): Promise<(Restaurant & { menuItems: any[] })[]> {
    // Using static data instead of database
    // return this.prisma.restaurant.findMany({
    //   where: { country },
    //   include: {
    //     menuItems: true,
    //   },
    // });

    const restaurants = staticRestaurants.filter(r => r.country === country);
    return restaurants.map(restaurant => ({
      ...restaurant,
      menuItems: staticMenuItems.filter(item => item.restaurantId === restaurant.id),
    }));
  }
}
