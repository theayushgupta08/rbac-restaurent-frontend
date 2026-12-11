import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { CreateOrderDto } from './dto/create-order.dto';
import { AddItemDto } from './dto/add-item.dto';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Create a new order' })
  @ApiResponse({ status: 201, description: 'Order created' })
  async create(
    @Body() createOrderDto: CreateOrderDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.ordersService.create(createOrderDto, user);
  }

  @Post(':id/items')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Add item to order' })
  @ApiResponse({ status: 200, description: 'Item added to order' })
  async addItem(
    @Param('id') orderId: string,
    @Body() addItemDto: AddItemDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.ordersService.addItem(orderId, addItemDto, user);
  }

  @Post(':id/checkout')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Checkout and pay for order (ADMIN/MANAGER only)' })
  @ApiResponse({ status: 200, description: 'Order checked out' })
  @ApiResponse({ status: 403, description: 'Forbidden: Only ADMIN/MANAGER can checkout' })
  async checkout(
    @Param('id') orderId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.ordersService.checkout(orderId, user);
  }

  @Post(':id/cancel')
  @Roles(UserRole.ADMIN, UserRole.MANAGER)
  @ApiOperation({ summary: 'Cancel order (ADMIN/MANAGER only)' })
  @ApiResponse({ status: 200, description: 'Order cancelled' })
  @ApiResponse({ status: 403, description: 'Forbidden: Only ADMIN/MANAGER can cancel' })
  async cancel(
    @Param('id') orderId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.ordersService.cancel(orderId, user);
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Get all orders for current user' })
  @ApiResponse({ status: 200, description: 'List of orders' })
  async findAll(@CurrentUser() user: CurrentUserPayload) {
    return this.ordersService.findByUserId(user);
  }

  @Get(':id')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Get order by ID (with country access control)' })
  @ApiResponse({ status: 200, description: 'Order details' })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async findById(
    @Param('id') orderId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.ordersService.findById(orderId, user);
  }
}
