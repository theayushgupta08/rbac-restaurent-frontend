import { Injectable, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PaymentsRepository } from './repositories/payments.repository';
import { UserRole, PaymentMethodType } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { UpdatePaymentMethodDto } from './dto/update-payment-method.dto';
import { CreatePaymentMethodDto } from './dto/create-payment-method.dto';

@Injectable()
export class PaymentsService {
  constructor(private paymentsRepository: PaymentsRepository) {}

  async createPaymentMethod(
    createPaymentMethodDto: CreatePaymentMethodDto,
    currentUser: CurrentUserPayload,
  ) {
    // Check RBAC: Only ADMIN can create payment method
    if (currentUser.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN can create payment method');
    }

    return this.paymentsRepository.create(
      currentUser.userId,
      createPaymentMethodDto.type,
      createPaymentMethodDto.last4Digits,
    );
  }

  async updatePaymentMethod(
    methodId: string,
    updatePaymentMethodDto: UpdatePaymentMethodDto,
    currentUser: CurrentUserPayload,
  ) {
    // Check RBAC: Only ADMIN can update payment method
    if (currentUser.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN can update payment method');
    }

    return this.paymentsRepository.update(
      methodId,
      currentUser.userId,
      updatePaymentMethodDto.type,
      updatePaymentMethodDto.last4Digits,
    );
  }

  async deletePaymentMethod(methodId: string, currentUser: CurrentUserPayload) {
    // Check RBAC: Only ADMIN can delete payment method
    if (currentUser.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only ADMIN can delete payment method');
    }

    await this.paymentsRepository.delete(methodId, currentUser.userId);
  }

  async getPaymentMethods(currentUser: CurrentUserPayload) {
    // Return all payment methods for the current user
    return this.paymentsRepository.findAllByUserId(currentUser.userId);
  }

  async getPaymentMethod(currentUser: CurrentUserPayload) {
    // Legacy method for backward compatibility - returns first method
    return this.paymentsRepository.findByUserId(currentUser.userId);
  }
}
