import { Injectable, NotFoundException } from '@nestjs/common';
import { MenuRepository } from './repositories/menu.repository';
import { UserRole, Country } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class MenuService {
  constructor(private menuRepository: MenuRepository) {}

  async findByRestaurantId(restaurantId: string, currentUser: CurrentUserPayload) {
    const menuItems = await this.menuRepository.findByRestaurantId(
      restaurantId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (menuItems.length === 0) {
      throw new NotFoundException('Restaurant not found or no access');
    }

    return menuItems;
  }

  async findById(id: string, currentUser: CurrentUserPayload) {
    const menuItem = await this.menuRepository.findById(
      id,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!menuItem) {
      throw new NotFoundException('Menu item not found');
    }

    return menuItem;
  }
}
