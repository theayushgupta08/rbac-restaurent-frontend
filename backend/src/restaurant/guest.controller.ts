import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Response } from 'express';
import { CreateServiceRequestDto, SubmitOrderDto } from './dto';
import { FloorService } from './floor.service';
import { GuestService } from './guest.service';
import { ManagementService } from './management.service';
import { OrdersService } from './orders.service';

@ApiTags('Guest ordering')
@Controller('public')
export class GuestController {
  constructor(
    private readonly guest: GuestService,
    private readonly orders: OrdersService,
    private readonly floor: FloorService,
    private readonly management: ManagementService,
  ) {}

  @Get('qr/:token')
  @ApiOperation({ summary: 'Resolve a table code and load its menu' })
  getMenu(@Param('token') token: string) {
    return this.guest.getMenu(token);
  }

  @Get('qr/:token/table')
  getTable(@Param('token') token: string) {
    return this.guest.getTable(token);
  }

  @Get('qr/:token/sessions/:sessionId')
  getSession(
    @Param('token') token: string,
    @Param('sessionId') sessionId: string,
  ) {
    return this.guest.getSession(token, sessionId);
  }

  @Post('qr/:token/orders')
  @UseGuards(ThrottlerGuard)
  @ApiOperation({ summary: 'Place an order; safe to retry with the same key' })
  placeOrder(@Param('token') token: string, @Body() dto: SubmitOrderDto) {
    return this.orders.placeAsGuest(token, dto);
  }

  @Post('qr/:token/orders/:orderId/cancel')
  @UseGuards(ThrottlerGuard)
  cancelOrder(
    @Param('token') token: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orders.cancelAsGuest(token, orderId);
  }

  @Post('qr/:token/service-requests')
  @UseGuards(ThrottlerGuard)
  requestService(
    @Param('token') token: string,
    @Body() dto: CreateServiceRequestDto,
  ) {
    return this.floor.requestService(token, dto.type);
  }

  @Get('images/:id')
  async getImage(@Param('id') id: string, @Res() res: Response) {
    const image = await this.management.getImage(id);
    res
      .set('Cache-Control', 'public, max-age=31536000, immutable')
      .type(image.contentType)
      .send(Buffer.from(image.data));
  }
}
