import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RestaurantMvpService } from './restaurant-mvp.service';
import { SubmitOrderDto } from './dto';

@ApiTags('Customer QR ordering')
@Controller('public/qr')
export class GuestController {
  constructor(private readonly service: RestaurantMvpService) {}

  @Get(':token')
  @ApiOperation({ summary: 'Resolve a table QR code and load its menu' })
  getMenu(@Param('token') token: string) {
    return this.service.getPublicMenu(token);
  }

  @Post(':token/session')
  startSession(@Param('token') token: string) {
    return this.service.startGuestSession(token);
  }

  @Get(':token/sessions/:sessionId')
  getSession(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.service.getPublicSession(token, sessionId);
  }

  @Post(':token/orders')
  @ApiOperation({
    summary: 'Submit an idempotent order round for a table session',
  })
  submitOrder(@Param('token') token: string, @Body() dto: SubmitOrderDto) {
    return this.service.submitGuestOrder(token, dto);
  }

  @Post(':token/orders/:orderId/cancel')
  cancelOrder(
    @Param('token') token: string,
    @Param('orderId') orderId: string,
  ) {
    return this.service.cancelGuestOrder(token, orderId);
  }

  @Get(':token/sessions/:sessionId/bill')
  @ApiOperation({ summary: 'Get a paid bill for a table session' })
  getBill(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.service.getPaidBill(token, sessionId);
  }
}
