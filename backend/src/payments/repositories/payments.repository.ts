import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { PaymentMethod, PaymentMethodType } from '@prisma/client';
import { staticPaymentMethods } from '../../common/data/static-data';

@Injectable()
export class PaymentsRepository {
  // constructor(private prisma: PrismaService) {}

  async findByUserId(userId: string): Promise<PaymentMethod | null> {
    // Using static data instead of database
    // return this.prisma.paymentMethod.findFirst({
    //   where: { userId },
    //   orderBy: { createdAt: 'desc' },
    // });

    const methods = staticPaymentMethods
      .filter(pm => pm.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    
    return methods[0] || null;
  }

  async findAllByUserId(userId: string): Promise<PaymentMethod[]> {
    // Using static data instead of database
    // return this.prisma.paymentMethod.findMany({
    //   where: { userId },
    //   orderBy: { createdAt: 'desc' },
    // });

    return staticPaymentMethods
      .filter(pm => pm.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  async create(
    userId: string,
    type: PaymentMethodType,
    last4Digits: string,
  ): Promise<PaymentMethod> {
    // Using static data instead of database
    // return this.prisma.paymentMethod.create({
    //   data: { userId, type, last4Digits },
    // });

    const newMethod: PaymentMethod = {
      id: `pm-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      userId,
      type,
      last4Digits,
      createdAt: new Date(),
    };

    staticPaymentMethods.push(newMethod);
    return newMethod;
  }

  async update(
    methodId: string,
    userId: string,
    type: PaymentMethodType,
    last4Digits: string,
  ): Promise<PaymentMethod> {
    // Using static data instead of database
    // return this.prisma.paymentMethod.update({
    //   where: { id: methodId, userId },
    //   data: { type, last4Digits },
    // });

    const method = staticPaymentMethods.find(
      pm => pm.id === methodId && pm.userId === userId
    );

    if (!method) {
      throw new Error('Payment method not found');
    }

    method.type = type;
    method.last4Digits = last4Digits;
    return method;
  }

  async delete(methodId: string, userId: string): Promise<void> {
    // Using static data instead of database
    // return this.prisma.paymentMethod.delete({
    //   where: { id: methodId, userId },
    // });

    const index = staticPaymentMethods.findIndex(
      pm => pm.id === methodId && pm.userId === userId
    );

    if (index === -1) {
      throw new Error('Payment method not found');
    }

    staticPaymentMethods.splice(index, 1);
  }

  async createOrUpdate(
    userId: string,
    type: PaymentMethodType,
    last4Digits: string,
  ): Promise<PaymentMethod> {
    // Legacy method for backward compatibility
    const existing = staticPaymentMethods.find(pm => pm.userId === userId);

    if (existing) {
      // Update existing
      existing.type = type;
      existing.last4Digits = last4Digits;
      return existing;
    }

    // Create new
    return this.create(userId, type, last4Digits);
  }
}
