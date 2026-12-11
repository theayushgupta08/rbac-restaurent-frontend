import { Controller, Get, Post, Put, Delete, Body, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';

@ApiTags('Payments')
@ApiBearerAuth()
@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('methods')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Get all payment methods for current user' })
  @ApiResponse({ status: 200, description: 'List of payment methods' })
  async getPaymentMethods(@CurrentUser() user: CurrentUserPayload) {
    return this.paymentsService.getPaymentMethods(user);
  }

  @Get('method')
  @Roles(UserRole.ADMIN, UserRole.MANAGER, UserRole.MEMBER)
  @ApiOperation({ summary: 'Get current user payment method (legacy - returns first method)' })
  @ApiResponse({ status: 200, description: 'Payment method details' })
  async getPaymentMethod(@CurrentUser() user: CurrentUserPayload) {
    return this.paymentsService.getPaymentMethod(user);
  }

  @Post('method')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Create new payment method (ADMIN only)' })
  @ApiResponse({ status: 201, description: 'Payment method created' })
  @ApiResponse({ status: 403, description: 'Forbidden: Only ADMIN can create payment method' })
  async createPaymentMethod(
    @Body() createPaymentMethodDto: CreatePaymentMethodDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.paymentsService.createPaymentMethod(createPaymentMethodDto, user);
  }

  @Put('method/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Update payment method (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Payment method updated' })
  @ApiResponse({ status: 403, description: 'Forbidden: Only ADMIN can update payment method' })
  @ApiResponse({ status: 404, description: 'Payment method not found' })
  async updatePaymentMethod(
    @Param('id') methodId: string,
    @Body() updatePaymentMethodDto: UpdatePaymentMethodDto,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.paymentsService.updatePaymentMethod(methodId, updatePaymentMethodDto, user);
  }

  @Delete('method/:id')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete payment method (ADMIN only)' })
  @ApiResponse({ status: 200, description: 'Payment method deleted' })
  @ApiResponse({ status: 403, description: 'Forbidden: Only ADMIN can delete payment method' })
  @ApiResponse({ status: 404, description: 'Payment method not found' })
  async deletePaymentMethod(
    @Param('id') methodId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    await this.paymentsService.deletePaymentMethod(methodId, user);
    return { message: 'Payment method deleted successfully' };
  }
}
