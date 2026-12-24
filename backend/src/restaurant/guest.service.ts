import { Injectable, NotFoundException } from '@nestjs/common';
import { TableSessionStatus } from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { SESSION_SELECT, toSessionView } from './session-view';
import { TableQrService } from './table-qr.service';

/** What a guest sees after scanning a table's code. */
@Injectable()
export class GuestService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tableQr: TableQrService,
  ) {}

  async getMenu(token: string) {
    const { id, name, restaurant } = await this.tableQr.resolve(token);
    const [categories, items] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { restaurantId: restaurant.id, isActive: true },
        select: { id: true, name: true, taxRateBps: true },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: {
          restaurantId: restaurant.id,
          isActive: true,
          OR: [{ categoryId: null }, { category: { isActive: true } }],
        },
        select: {
          id: true,
          name: true,
          description: true,
          priceMinor: true,
          taxRateBps: true,
          categoryId: true,
          diet: true,
          isFeatured: true,
          isAvailable: true,
          imageId: true,
        },
        orderBy: { name: 'asc' },
      }),
    ]);
    return {
      restaurant: {
        name: restaurant.name,
        currencyCode: restaurant.currencyCode,
        taxPricingMode: restaurant.taxPricingMode,
        address: restaurant.address,
        phone: restaurant.phone,
        taxId: restaurant.taxId,
        upiId: restaurant.currencyCode === 'INR' ? restaurant.upiId : null,
      },
      table: { id, name },
      categories,
      items,
    };
  }

  /** The table's open bill, if any, and calls staff have not answered yet. */
  async getTable(token: string) {
    const table = await this.tableQr.resolve(token);
    const [session, requests] = await Promise.all([
      this.prisma.tableSession.findFirst({
        where: { tableId: table.id, status: TableSessionStatus.OPEN },
        select: SESSION_SELECT,
      }),
      this.prisma.serviceRequest.findMany({
        where: { tableId: table.id, resolvedAt: null },
        select: { id: true, type: true, createdAt: true },
      }),
    ]);
    return { session: session && toSessionView(session), requests };
  }

  /** A specific visit, so guests can still open their bill after paying. */
  async getSession(token: string, sessionId: string) {
    const table = await this.tableQr.resolve(token);
    const session = await this.prisma.tableSession.findFirst({
      where: { id: sessionId, tableId: table.id },
      select: SESSION_SELECT,
    });
    if (!session) throw new NotFoundException('Bill not found');
    return toSessionView(session);
  }
}
