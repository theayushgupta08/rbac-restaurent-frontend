import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { OrdersRepository } from './repositories/orders.repository';
import { RestaurantsRepository } from '../restaurants/repositories/restaurants.repository';
import { MenuRepository } from '../menu/repositories/menu.repository';
import { UserRole, Country, OrderStatus } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { CreateOrderDto } from './dto/create-order.dto';
import { AddItemDto } from './dto/add-item.dto';

@Injectable()
export class OrdersService {
  constructor(
    private ordersRepository: OrdersRepository,
    private restaurantsRepository: RestaurantsRepository,
    private menuRepository: MenuRepository,
  ) {}

  async create(createOrderDto: CreateOrderDto, currentUser: CurrentUserPayload) {
    // Verify restaurant exists and user has access
    const restaurant = await this.restaurantsRepository.findById(
      createOrderDto.restaurantId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!restaurant) {
      throw new NotFoundException('Restaurant not found or no access');
    }

    return this.ordersRepository.create(
      currentUser.userId,
      createOrderDto.restaurantId,
      currentUser.country as Country,
    );
  }

  async addItem(
    orderId: string,
    addItemDto: AddItemDto,
    currentUser: CurrentUserPayload,
  ) {
    // Verify order exists and user has access
    const order = await this.ordersRepository.findById(
      orderId,
      currentUser.role as UserRole,
      currentUser.country as Country,
      currentUser.userId,
    );

    if (!order) {
      throw new NotFoundException('Order not found or no access');
    }

    if (order.status !== OrderStatus.CREATED) {
      throw new BadRequestException('Cannot modify order that is not in CREATED status');
    }

    // Verify menu item exists and is from same country
    const menuItem = await this.menuRepository.findById(
      addItemDto.menuItemId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!menuItem) {
      throw new NotFoundException('Menu item not found or no access');
    }

    // Verify menu item belongs to the order's restaurant
    if (menuItem.restaurantId !== order.restaurantId) {
      throw new BadRequestException('Menu item does not belong to the restaurant');
    }

    return this.ordersRepository.addItem(orderId, addItemDto.menuItemId, addItemDto.quantity);
  }

  async checkout(orderId: string, currentUser: CurrentUserPayload) {
    // Check RBAC: Only ADMIN and MANAGER can checkout
    if (currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.MANAGER) {
      throw new ForbiddenException('Only ADMIN and MANAGER can checkout orders');
    }

    const order = await this.ordersRepository.findById(
      orderId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!order) {
      throw new NotFoundException('Order not found or no access');
    }

    if (order.status !== OrderStatus.CREATED) {
      throw new BadRequestException('Order is not in CREATED status');
    }

    if (order.orderItems.length === 0) {
      throw new BadRequestException('Cannot checkout empty order');
    }

    return this.ordersRepository.checkout(orderId);
  }

  async cancel(orderId: string, currentUser: CurrentUserPayload) {
    // Check RBAC: Only ADMIN and MANAGER can cancel
    if (currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.MANAGER) {
      throw new ForbiddenException('Only ADMIN and MANAGER can cancel orders');
    }

    const order = await this.ordersRepository.findById(
      orderId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!order) {
      throw new NotFoundException('Order not found or no access');
    }

    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestException('Order is already cancelled');
    }

    if (order.status === OrderStatus.PAID) {
      throw new BadRequestException('Cannot cancel paid order');
    }

    return this.ordersRepository.cancel(orderId);
  }

  async findById(orderId: string, currentUser: CurrentUserPayload) {
    const order = await this.ordersRepository.findById(
      orderId,
      currentUser.role as UserRole,
      currentUser.country as Country,
      currentUser.userId,
    );

    if (!order) {
      throw new NotFoundException('Order not found or no access');
    }

    return order;
  }

  async findByUserId(currentUser: CurrentUserPayload) {
    return this.ordersRepository.findByUserId(
      currentUser.userId,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );
  }
}
