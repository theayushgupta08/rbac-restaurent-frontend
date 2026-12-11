import { Injectable, NotFoundException } from '@nestjs/common';
import { RestaurantsRepository } from './repositories/restaurants.repository';
import { UserRole, Country } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class RestaurantsService {
  constructor(private restaurantsRepository: RestaurantsRepository) {}

  async findAll(currentUser: CurrentUserPayload) {
    return this.restaurantsRepository.findAll(
      currentUser.role as UserRole,
      currentUser.country as Country,
    );
  }

  async findById(id: string, currentUser: CurrentUserPayload) {
    const restaurant = await this.restaurantsRepository.findById(
      id,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found');
    }

    return restaurant;
  }
}
