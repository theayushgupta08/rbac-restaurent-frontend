import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RestaurantMvpService } from './restaurant-mvp.service';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  CreateStaffDto,
  CreateTableDto,
  UpdateCategoryDto,
  UpdateMenuItemDto,
  UpdateRestaurantDto,
  UpdateTableDto,
} from './dto';

@ApiTags('Restaurant management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff')
export class AdminController {
  constructor(private readonly service: RestaurantMvpService) {}

  @Get('restaurants')
  listRestaurants(@CurrentUser() user: CurrentUserPayload) {
    return this.service.listRestaurantsForStaff(user.userId);
  }

  @Get('restaurants/:restaurantId')
  getSettings(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.getRestaurantSettings(user.userId, restaurantId);
  }

  @Patch('restaurants/:restaurantId')
  updateSettings(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: UpdateRestaurantDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.updateRestaurant(user.userId, restaurantId, dto);
  }

  @Get('restaurants/:restaurantId/members')
  listStaff(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.listStaff(user.userId, restaurantId);
  }

  @Post('restaurants/:restaurantId/members')
  createStaff(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateStaffDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.createStaff(user.userId, restaurantId, dto);
  }

  @Post('restaurants/:restaurantId/categories')
  createCategory(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateCategoryDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.createCategory(user.userId, restaurantId, dto);
  }

  @Patch('restaurants/:restaurantId/categories/:categoryId')
  updateCategory(
    @Param('restaurantId') restaurantId: string,
    @Param('categoryId') categoryId: string,
    @Body() dto: UpdateCategoryDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.updateCategory(
      user.userId,
      restaurantId,
      categoryId,
      dto,
    );
  }

  @Post('restaurants/:restaurantId/menu-items')
  createMenuItem(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateMenuItemDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.createMenuItem(user.userId, restaurantId, dto);
  }

  @Patch('restaurants/:restaurantId/menu-items/:menuItemId')
  updateMenuItem(
    @Param('restaurantId') restaurantId: string,
    @Param('menuItemId') menuItemId: string,
    @Body() dto: UpdateMenuItemDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.updateMenuItem(
      user.userId,
      restaurantId,
      menuItemId,
      dto,
    );
  }

  @Get('restaurants/:restaurantId/tables')
  listTables(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.listTables(user.userId, restaurantId);
  }

  @Post('restaurants/:restaurantId/tables')
  createTable(
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateTableDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.createTable(user.userId, restaurantId, dto);
  }

  @Post('restaurants/:restaurantId/tables/:tableId/rotate-qr')
  rotateQr(
    @Param('restaurantId') restaurantId: string,
    @Param('tableId') tableId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.rotateTableQr(user.userId, restaurantId, tableId);
  }

  @Patch('restaurants/:restaurantId/tables/:tableId')
  updateTable(
    @Param('restaurantId') restaurantId: string,
    @Param('tableId') tableId: string,
    @Body() dto: UpdateTableDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.updateTable(user.userId, restaurantId, tableId, dto);
  }
}
