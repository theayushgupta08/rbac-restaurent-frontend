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
import { RejectOrderDto, UpdateDiningOrderStatusDto } from './dto';
import { RestaurantMvpService } from './restaurant-mvp.service';

@ApiTags('Staff orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff/restaurants/:restaurantId/orders')
export class OrdersController {
  constructor(private readonly service: RestaurantMvpService) {}

  @Get()
  list(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.listRestaurantOrders(user.userId, restaurantId);
  }

  @Post(':orderId/approve')
  approve(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.approveOrder(
      user.userId,
      restaurantId,
      orderId,
      {},
      true,
    );
  }

  @Post(':orderId/reject')
  reject(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @Body() dto: RejectOrderDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.approveOrder(
      user.userId,
      restaurantId,
      orderId,
      dto,
      false,
    );
  }

  @Patch(':orderId/status')
  updateStatus(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @Body() dto: UpdateDiningOrderStatusDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.updateOrderStatus(
      user.userId,
      restaurantId,
      orderId,
      dto,
    );
  }
}
