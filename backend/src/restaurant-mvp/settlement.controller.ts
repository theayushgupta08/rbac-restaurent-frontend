import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RestaurantMvpService } from './restaurant-mvp.service';

@ApiTags('Cashier')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff/restaurants/:restaurantId')
export class SettlementController {
  constructor(private readonly service: RestaurantMvpService) {}

  @Get('sessions')
  listOpenSessions(
    @Param('restaurantId') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.listOpenSessions(user.userId, restaurantId);
  }

  @Post('sessions/:sessionId/settle')
  settle(
    @Param('restaurantId') restaurantId: string,
    @Param('sessionId') sessionId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.settleSession(user.userId, restaurantId, sessionId);
  }

  @Get('sales/daily')
  dailySales(
    @Param('restaurantId') restaurantId: string,
    @Query('date') date: string | undefined,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.service.getDailySales(user.userId, restaurantId, date);
  }
}
