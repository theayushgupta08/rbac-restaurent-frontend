import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  DiningOrderStatus,
  Prisma,
  StaffRole,
  TableSessionStatus,
} from '@prisma/client';
import { createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { SubmitOrderDto, UpdateOrderStatusDto } from './dto';
import { EventsGateway } from './events.gateway';
import { assertMinorAmount } from './money';
import { transitionRoles } from './order-flow';
import { ORDER_SELECT } from './session-view';
import { StaffAccessService } from './staff-access.service';
import { TableQrService } from './table-qr.service';
import { lockTable } from './table-lock';

interface OrderingTable {
  id: string;
  restaurantId: string;
  restaurant: { autoAcceptOrders: boolean };
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StaffAccessService,
    private readonly events: EventsGateway,
    private readonly tableQr: TableQrService,
  ) {}

  /** Orders on open bills: everything the kitchen and floor still act on. */
  async listOpen(userId: string, restaurantId: string) {
    await this.access.requireMembership(userId, restaurantId);
    return this.prisma.diningOrder.findMany({
      where: {
        session: { restaurantId, status: TableSessionStatus.OPEN },
        status: {
          notIn: [DiningOrderStatus.REJECTED, DiningOrderStatus.CANCELLED],
        },
      },
      select: {
        ...ORDER_SELECT,
        session: { select: { table: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async placeAsGuest(token: string, dto: SubmitOrderDto) {
    return this.place(await this.tableQr.resolve(token), dto);
  }

  async placeAsStaff(
    userId: string,
    restaurantId: string,
    tableId: string,
    dto: SubmitOrderDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, [
      StaffRole.OWNER_ADMIN,
      StaffRole.WAITER,
      StaffRole.CASHIER,
    ]);
    const table = await this.prisma.restaurantTable.findFirst({
      where: { id: tableId, restaurantId, isActive: true },
      include: { restaurant: true },
    });
    if (!table) throw new NotFoundException('Table not found');
    return this.place(table, dto, userId);
  }

  async updateStatus(
    userId: string,
    restaurantId: string,
    orderId: string,
    dto: UpdateOrderStatusDto,
  ) {
    const { role } = await this.access.requireMembership(userId, restaurantId);
    const order = await this.changeStatus(
      { id: orderId, session: { restaurantId } },
      (from) => {
        const roles = transitionRoles(from, dto.status);
        if (!roles.length) {
          throw new ConflictException(
            'This order has already moved on. Refresh to see its status.',
          );
        }
        if (!roles.includes(role)) {
          throw new ForbiddenException('Your role cannot make this change');
        }
        return {
          status: dto.status,
          ...(from === DiningOrderStatus.PENDING_APPROVAL && {
            approvedAt: new Date(),
            approvedByUserId: userId,
          }),
          ...(dto.status === DiningOrderStatus.READY && {
            readyAt: new Date(),
          }),
          ...(dto.reason && { rejectionReason: dto.reason }),
        };
      },
    );
    this.events.notify('order:updated', restaurantId, order);
    return order;
  }

  /** Guests can withdraw an order until the restaurant accepts it. */
  async cancelAsGuest(token: string, orderId: string) {
    const table = await this.tableQr.resolve(token);
    const order = await this.changeStatus(
      { id: orderId, session: { tableId: table.id } },
      (from) => {
        if (from !== DiningOrderStatus.PENDING_APPROVAL) {
          throw new ConflictException(
            'The kitchen already has this order. Ask a member of staff.',
          );
        }
        return { status: DiningOrderStatus.CANCELLED };
      },
    );
    this.events.notify('order:updated', table.restaurantId, order);
    return order;
  }

  /** Holds the table lock so a status never changes under a settlement. */
  private async changeStatus(
    where: Prisma.DiningOrderWhereInput,
    decide: (
      from: DiningOrderStatus,
    ) => Prisma.DiningOrderUncheckedUpdateInput & {
      status: DiningOrderStatus;
    },
  ) {
    const target = await this.prisma.diningOrder.findFirst({
      where,
      select: { id: true, session: { select: { tableId: true } } },
    });
    if (!target) throw new NotFoundException('Order not found');
    const { tableId } = target.session;

    return this.prisma.$transaction(async (tx) => {
      await lockTable(tx, tableId);
      const current = await tx.diningOrder.findUniqueOrThrow({
        where: { id: target.id },
        select: { status: true, session: { select: { status: true } } },
      });
      if (current.session.status !== TableSessionStatus.OPEN) {
        throw new ConflictException('This bill is already closed');
      }
      const data = decide(current.status);
      await tx.diningOrder.update({ where: { id: target.id }, data });
      return { orderId: target.id, tableId, status: data.status };
    });
  }

  private async place(
    table: OrderingTable,
    dto: SubmitOrderDto,
    staffUserId?: string,
  ) {
    const lines = dto.items
      .map(({ menuItemId, quantity, note }) => ({
        menuItemId,
        quantity,
        note: note || null,
      }))
      .sort((a, b) => a.menuItemId.localeCompare(b.menuItemId));
    const notes = dto.notes || null;
    const requestHash = createHash('sha256')
      .update(JSON.stringify({ lines, notes }))
      .digest('hex');

    const result = await this.prisma.$transaction(async (tx) => {
      await lockTable(tx, table.id);

      const existing = await tx.diningOrder.findFirst({
        where: {
          idempotencyKey: dto.idempotencyKey,
          session: { tableId: table.id },
        },
        select: { ...ORDER_SELECT, requestHash: true, sessionId: true },
      });
      if (existing) {
        const { requestHash: previous, sessionId, ...order } = existing;
        if (previous !== requestHash) {
          throw new ConflictException('This order was already sent');
        }
        return { sessionId, order, duplicate: true };
      }

      const items = await this.priceLines(tx, table.restaurantId, lines);
      // A bill opens with the first order, so scanning a code costs nothing.
      const session =
        (await tx.tableSession.findFirst({
          where: { tableId: table.id, status: TableSessionStatus.OPEN },
        })) ??
        (await tx.tableSession.create({
          data: { tableId: table.id, restaurantId: table.restaurantId },
        }));
      const last = await tx.diningOrder.aggregate({
        where: { sessionId: session.id },
        _max: { roundNumber: true },
      });
      const accepted = !!staffUserId || table.restaurant.autoAcceptOrders;
      const order = await tx.diningOrder.create({
        data: {
          sessionId: session.id,
          roundNumber: (last._max.roundNumber ?? 0) + 1,
          idempotencyKey: dto.idempotencyKey,
          requestHash,
          status: accepted
            ? DiningOrderStatus.ACCEPTED
            : DiningOrderStatus.PENDING_APPROVAL,
          autoAccepted: accepted && !staffUserId,
          approvedAt: accepted ? new Date() : null,
          approvedByUserId: staffUserId,
          placedByUserId: staffUserId,
          notes,
          items: { create: items },
        },
        select: ORDER_SELECT,
      });
      return { sessionId: session.id, order, duplicate: false };
    });

    if (!result.duplicate) {
      this.events.notify('order:created', table.restaurantId, {
        tableId: table.id,
        orderId: result.order.id,
      });
    }
    return result;
  }

  private async priceLines(
    tx: Prisma.TransactionClient,
    restaurantId: string,
    lines: Array<{ menuItemId: string; quantity: number; note: string | null }>,
  ) {
    const menu = await tx.menuItem.findMany({
      where: {
        id: { in: lines.map((line) => line.menuItemId) },
        restaurantId,
        isActive: true,
      },
      include: { category: true },
    });
    const byId = new Map(menu.map((item) => [item.id, item]));
    return lines.map((line) => {
      const item = byId.get(line.menuItemId);
      if (!item || !item.isAvailable || item.category?.isActive === false) {
        throw new BadRequestException(
          item
            ? `${item.name} just sold out. Remove it to continue.`
            : 'A dish in this order is no longer on the menu.',
        );
      }
      const lineSubtotalMinor = item.priceMinor * line.quantity;
      assertMinorAmount(lineSubtotalMinor);
      return {
        menuItemId: item.id,
        itemNameSnapshot: item.name,
        quantity: line.quantity,
        note: line.note,
        unitPriceMinorSnapshot: item.priceMinor,
        taxRateBpsSnapshot: item.taxRateBps ?? item.category?.taxRateBps ?? 0,
        lineSubtotalMinor,
      };
    });
  }
}
