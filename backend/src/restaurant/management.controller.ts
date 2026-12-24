import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/http/current-user.decorator';
import {
  CreateCategoryDto,
  CreateInviteDto,
  CreateMenuItemDto,
  CreateTableDto,
  CreateTablesDto,
  ReorderCategoriesDto,
  SetAvailabilityDto,
  UpdateCategoryDto,
  UpdateMemberDto,
  UpdateMenuItemDto,
  UpdateRestaurantDto,
  UpdateTableDto,
  UploadImageDto,
} from './dto';
import { ManagementService } from './management.service';

@ApiTags('Restaurant management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff/restaurants/:restaurantId')
export class ManagementController {
  constructor(private readonly management: ManagementService) {}

  @Get()
  getRestaurant(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.management.getRestaurant(user.userId, restaurantId);
  }

  @Patch()
  updateRestaurant(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: UpdateRestaurantDto,
  ) {
    return this.management.updateRestaurant(user.userId, restaurantId, dto);
  }

  @Get('menu')
  getMenu(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.management.getMenu(user.userId, restaurantId);
  }

  @Post('categories')
  createCategory(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateCategoryDto,
  ) {
    return this.management.createCategory(user.userId, restaurantId, dto);
  }

  @Put('categories/order')
  reorderCategories(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: ReorderCategoriesDto,
  ) {
    return this.management.reorderCategories(
      user.userId,
      restaurantId,
      dto.ids,
    );
  }

  @Patch('categories/:categoryId')
  updateCategory(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('categoryId') categoryId: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.management.updateCategory(
      user.userId,
      restaurantId,
      categoryId,
      dto,
    );
  }

  @Delete('categories/:categoryId')
  deleteCategory(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('categoryId') categoryId: string,
  ) {
    return this.management.deleteCategory(
      user.userId,
      restaurantId,
      categoryId,
    );
  }

  @Post('menu-items')
  createItem(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateMenuItemDto,
  ) {
    return this.management.createItem(user.userId, restaurantId, dto);
  }

  @Patch('menu-items/:itemId')
  updateItem(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UpdateMenuItemDto,
  ) {
    return this.management.updateItem(user.userId, restaurantId, itemId, dto);
  }

  @Put('menu-items/:itemId/availability')
  setAvailability(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
    @Body() dto: SetAvailabilityDto,
  ) {
    return this.management.setAvailability(
      user.userId,
      restaurantId,
      itemId,
      dto.isAvailable,
    );
  }

  @Put('menu-items/:itemId/image')
  setItemImage(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
    @Body() dto: UploadImageDto,
  ) {
    return this.management.setItemImage(
      user.userId,
      restaurantId,
      itemId,
      dto.dataBase64,
    );
  }

  @Delete('menu-items/:itemId/image')
  removeItemImage(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('itemId') itemId: string,
  ) {
    return this.management.setItemImage(
      user.userId,
      restaurantId,
      itemId,
      null,
    );
  }

  @Get('tables')
  listTables(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.management.listTables(user.userId, restaurantId);
  }

  @Post('tables')
  createTable(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateTableDto,
  ) {
    return this.management.createTable(user.userId, restaurantId, dto.name);
  }

  @Post('tables/bulk')
  createTables(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateTablesDto,
  ) {
    return this.management.createTables(user.userId, restaurantId, dto.count);
  }

  @Patch('tables/:tableId')
  updateTable(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('tableId') tableId: string,
    @Body() dto: UpdateTableDto,
  ) {
    return this.management.updateTable(user.userId, restaurantId, tableId, dto);
  }

  @Post('tables/:tableId/rotate-qr')
  rotateQr(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('tableId') tableId: string,
  ) {
    return this.management.rotateQr(user.userId, restaurantId, tableId);
  }

  @Get('team')
  listTeam(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.management.listTeam(user.userId, restaurantId);
  }

  @Patch('team/:memberId')
  updateMember(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberDto,
  ) {
    return this.management.updateMember(
      user.userId,
      restaurantId,
      memberId,
      dto,
    );
  }

  @Post('invites')
  createInvite(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Body() dto: CreateInviteDto,
  ) {
    return this.management.createInvite(user.userId, restaurantId, dto);
  }

  @Delete('invites/:inviteId')
  revokeInvite(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('inviteId') inviteId: string,
  ) {
    return this.management.revokeInvite(user.userId, restaurantId, inviteId);
  }
}
