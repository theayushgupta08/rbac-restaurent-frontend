import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/http/current-user.decorator';
import { SettleSessionDto, SubmitOrderDto, UpdateOrderStatusDto } from './dto';
import { OrdersService } from './orders.service';
import { FloorService } from './floor.service';
import { ReportsService } from './reports.service';

@ApiTags('Service')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff/restaurants/:restaurantId')
export class ServiceController {
  constructor(
    private readonly orders: OrdersService,
    private readonly floor: FloorService,
    private readonly reports: ReportsService,
  ) {}

  @Get('orders')
  listOpen(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.orders.listOpen(user.userId, restaurantId);
  }

  @Post('tables/:tableId/orders')
  placeAsStaff(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('tableId') tableId: string,
    @Body() dto: SubmitOrderDto,
  ) {
    return this.orders.placeAsStaff(user.userId, restaurantId, tableId, dto);
  }

  @Patch('orders/:orderId/status')
  updateStatus(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    return this.orders.updateStatus(user.userId, restaurantId, orderId, dto);
  }

  @Get('floor')
  getFloor(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
  ) {
    return this.floor.getFloor(user.userId, restaurantId);
  }

  @Get('bills')
  listClosed(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Query('date') date: string | undefined,
  ) {
    return this.floor.listClosed(user.userId, restaurantId, date);
  }

  @Post('sessions/:sessionId/settle')
  settle(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('sessionId') sessionId: string,
    @Body() dto: SettleSessionDto,
  ) {
    return this.floor.settle(user.userId, restaurantId, sessionId, dto);
  }

  @Post('sessions/:sessionId/release')
  release(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.floor.release(user.userId, restaurantId, sessionId);
  }

  @Post('service-requests/:requestId/resolve')
  resolveRequest(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Param('requestId') requestId: string,
  ) {
    return this.floor.resolveRequest(user.userId, restaurantId, requestId);
  }

  @Get('reports/sales')
  getSales(
    @CurrentUser() user: CurrentUserPayload,
    @Param('restaurantId') restaurantId: string,
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
  ) {
    return this.reports.getSales(user.userId, restaurantId, from, to);
  }
}
