import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  Prisma,
  ServiceRequestType,
  StaffRole,
  TableSessionStatus,
} from '@prisma/client';
import { PrismaService } from '../common/prisma/prisma.service';
import { addDays, assertDate, localDate, startOfLocalDate } from './dates';
import { SettleSessionDto } from './dto';
import { EventsGateway } from './events.gateway';
import { calculateTaxMinor, isBilled } from './money';
import { isUnfinished } from './order-flow';
import { SESSION_SELECT, toSessionView } from './session-view';
import { StaffAccessService } from './staff-access.service';
import { lockTable } from './table-lock';
import { TableQrService } from './table-qr.service';

const FLOOR_ROLES = [
  StaffRole.OWNER_ADMIN,
  StaffRole.WAITER,
  StaffRole.CASHIER,
];
const CASHIER_ROLES = [StaffRole.OWNER_ADMIN, StaffRole.CASHIER];

/** Tables, open bills, settlement and guest calls. */
@Injectable()
export class FloorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StaffAccessService,
    private readonly events: EventsGateway,
    private readonly tableQr: TableQrService,
  ) {}

  async getFloor(userId: string, restaurantId: string) {
    await this.access.requireMembership(userId, restaurantId, FLOOR_ROLES);
    const tables = await this.prisma.restaurantTable.findMany({
      where: { restaurantId, isActive: true },
      select: {
        id: true,
        name: true,
        requests: {
          where: { resolvedAt: null },
          select: { id: true, type: true, createdAt: true },
          orderBy: { createdAt: 'asc' },
        },
        sessions: {
          where: { status: TableSessionStatus.OPEN },
          select: SESSION_SELECT,
          take: 1,
        },
      },
    });
    return tables
      .sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true }),
      )
      .map(({ sessions, ...table }) => ({
        ...table,
        session: sessions[0] ? toSessionView(sessions[0]) : null,
      }));
  }

  async listClosed(userId: string, restaurantId: string, date?: string) {
    const { restaurant } = await this.access.requireMembership(
      userId,
      restaurantId,
      CASHIER_ROLES,
    );
    const day = date ?? localDate(new Date(), restaurant.timezone);
    assertDate(day);
    const sessions = await this.prisma.tableSession.findMany({
      where: {
        restaurantId,
        payment: {
          createdAt: {
            gte: startOfLocalDate(day, restaurant.timezone),
            lt: startOfLocalDate(addDays(day, 1), restaurant.timezone),
          },
        },
      },
      select: SESSION_SELECT,
      orderBy: { closedAt: 'desc' },
    });
    return { date: day, sessions: sessions.map(toSessionView) };
  }

  async settle(
    userId: string,
    restaurantId: string,
    sessionId: string,
    dto: SettleSessionDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, CASHIER_ROLES);
    const session = await this.prisma.$transaction(async (tx) => {
      const open = await this.lockOpenSession(tx, restaurantId, sessionId);
      if (open.orders.some((order) => isUnfinished(order.status))) {
        throw new ConflictException(
          'Some orders are still in progress. Serve or cancel them first.',
        );
      }
      const billed = open.orders.filter(isBilled);
      if (!billed.length) {
        throw new BadRequestException(
          'There is nothing to pay. Free the table instead.',
        );
      }
      const { bill, taxPricingMode, currencyCode } = toSessionView(open);
      if (bill.totalMinor !== dto.expectedTotalMinor) {
        throw new ConflictException(
          'The bill has changed. Check the new total and try again.',
        );
      }

      for (const item of billed.flatMap((order) => order.items)) {
        await tx.diningOrderItem.update({
          where: { id: item.id },
          data: {
            taxAmountMinor: calculateTaxMinor(
              item.lineSubtotalMinor,
              item.taxRateBpsSnapshot,
              taxPricingMode === 'INCLUSIVE',
            ),
          },
        });
      }
      const { nextBillNumber } = await tx.restaurant.update({
        where: { id: restaurantId },
        data: { nextBillNumber: { increment: 1 } },
        select: { nextBillNumber: true },
      });
      const closed = await tx.tableSession.update({
        where: { id: sessionId },
        data: {
          status: TableSessionStatus.CLOSED,
          closedAt: new Date(),
          closedByUserId: userId,
          billNumber: nextBillNumber - 1,
          subtotalMinor: bill.subtotalMinor,
          taxMinor: bill.taxMinor,
          totalMinor: bill.totalMinor,
          taxPricingModeSnapshot: taxPricingMode,
          currencyCodeSnapshot: currencyCode,
          payment: {
            create: {
              amountMinor: bill.totalMinor,
              method: dto.method,
              reference: dto.reference || null,
              recordedByUserId: userId,
            },
          },
        },
        select: SESSION_SELECT,
      });
      await this.clearRequests(tx, closed.table.id, userId);
      return closed;
    });
    this.events.notify('session:closed', restaurantId, {
      tableId: session.table.id,
    });
    return toSessionView(session);
  }

  /** Closes a bill on which every order was rejected or cancelled. */
  async release(userId: string, restaurantId: string, sessionId: string) {
    await this.access.requireMembership(userId, restaurantId, FLOOR_ROLES);
    const tableId = await this.prisma.$transaction(async (tx) => {
      const open = await this.lockOpenSession(tx, restaurantId, sessionId);
      if (open.orders.some(isBilled)) {
        throw new ConflictException('This table still has orders to pay for');
      }
      await tx.tableSession.update({
        where: { id: sessionId },
        data: {
          status: TableSessionStatus.CLOSED,
          closedAt: new Date(),
          closedByUserId: userId,
        },
      });
      await this.clearRequests(tx, open.table.id, userId);
      return open.table.id;
    });
    this.events.notify('session:closed', restaurantId, { tableId });
    return { id: sessionId };
  }

  async requestService(token: string, type: ServiceRequestType) {
    const table = await this.tableQr.resolve(token);
    const { request, created } = await this.prisma.$transaction(async (tx) => {
      await lockTable(tx, table.id);
      const pending = await tx.serviceRequest.findFirst({
        where: { tableId: table.id, type, resolvedAt: null },
      });
      return {
        created: !pending,
        request:
          pending ??
          (await tx.serviceRequest.create({
            data: { restaurantId: table.restaurantId, tableId: table.id, type },
          })),
      };
    });
    if (created) {
      this.events.notify('service:requested', table.restaurantId, {
        tableId: table.id,
      });
    }
    return { id: request.id, type, createdAt: request.createdAt };
  }

  async resolveRequest(userId: string, restaurantId: string, id: string) {
    await this.access.requireMembership(userId, restaurantId, FLOOR_ROLES);
    const request = await this.prisma.serviceRequest.findFirst({
      where: { id, restaurantId },
    });
    if (!request) throw new NotFoundException('Request not found');
    await this.prisma.serviceRequest.updateMany({
      where: { id, resolvedAt: null },
      data: { resolvedAt: new Date(), resolvedByUserId: userId },
    });
    this.events.notify('service:resolved', restaurantId, {
      tableId: request.tableId,
    });
    return { id };
  }

  private async lockOpenSession(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    sessionId: string,
  ) {
    const reference = await tx.tableSession.findFirst({
      where: { id: sessionId, restaurantId },
      select: { tableId: true },
    });
    if (!reference) throw new NotFoundException('Bill not found');
    await lockTable(tx, reference.tableId);
    const session = await tx.tableSession.findUniqueOrThrow({
      where: { id: sessionId },
      select: SESSION_SELECT,
    });
    if (session.status !== TableSessionStatus.OPEN) {
      throw new ConflictException('This bill is already closed');
    }
    return session;
  }

  private clearRequests(
    tx: Prisma.TransactionClient,
    tableId: string,
    userId: string,
  ) {
    return tx.serviceRequest.updateMany({
      where: { tableId, resolvedAt: null },
      data: { resolvedAt: new Date(), resolvedByUserId: userId },
    });
  }
}
