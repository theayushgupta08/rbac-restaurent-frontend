import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  DiningOrderStatus,
  Prisma,
  SessionPaymentMethod,
  StaffRole,
  TableSessionStatus,
  TaxPricingMode,
  UserRole,
} from '@prisma/client';
import { randomBytes, createHash } from 'node:crypto';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../common/prisma/prisma.service';
import { StaffAccessService } from './staff-access.service';
import { OrderEventsGateway } from './order-events.gateway';
import {
  CreateCategoryDto,
  CreateMenuItemDto,
  CreateStaffDto,
  CreateTableDto,
  RejectOrderDto,
  SetupOwnerDto,
  SubmitOrderDto,
  UpdateCategoryDto,
  UpdateDiningOrderStatusDto,
  UpdateMenuItemDto,
  UpdateRestaurantDto,
  UpdateTableDto,
} from './dto';
import { assertMinorAmount, calculateTaxMinor } from './money';

const OWNER_ROLE = [StaffRole.OWNER_ADMIN];
const APPROVER_ROLES = [StaffRole.OWNER_ADMIN, StaffRole.KITCHEN];
const ALL_STAFF_ROLES = [
  StaffRole.OWNER_ADMIN,
  StaffRole.KITCHEN,
  StaffRole.WAITER,
  StaffRole.CASHIER,
];

@Injectable()
export class RestaurantMvpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly staffAccess: StaffAccessService,
    private readonly events: OrderEventsGateway,
    private readonly config: ConfigService,
  ) {}

  async setupOwner(dto: SetupOwnerDto) {
    const password = await bcrypt.hash(dto.ownerPassword, 12);

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const ownerCount = await tx.restaurantStaff.count({
            where: { role: StaffRole.OWNER_ADMIN, isActive: true },
          });
          if (ownerCount > 0) {
            throw new ConflictException(
              'Restaurant setup has already been completed',
            );
          }

          const user = await tx.user.create({
            data: {
              name: dto.ownerName,
              email: dto.ownerEmail.toLowerCase(),
              password,
              role: UserRole.ADMIN,
              country: dto.country,
            },
            select: { id: true, name: true, email: true },
          });
          const restaurant = await tx.restaurant.create({
            data: {
              name: dto.restaurantName,
              country: dto.country,
              currencyCode: dto.currencyCode,
              timezone: dto.timezone,
              taxPricingMode: TaxPricingMode.EXCLUSIVE,
            },
          });
          await tx.restaurantStaff.create({
            data: {
              restaurantId: restaurant.id,
              userId: user.id,
              role: StaffRole.OWNER_ADMIN,
            },
          });

          return { user, restaurant };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2034'
      ) {
        throw new ConflictException(
          'Restaurant setup has already been completed',
        );
      }
      throw error;
    }
  }

  async listRestaurantsForStaff(userId: string) {
    const memberships = await this.prisma.restaurantStaff.findMany({
      where: { userId, isActive: true, restaurant: { isActive: true } },
      include: { restaurant: true },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map(({ restaurant, role }) => ({ ...restaurant, role }));
  }

  async getRestaurantSettings(userId: string, restaurantId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId);
    return this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      include: {
        menuCategories: { orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] },
        menuItems: { orderBy: { name: 'asc' } },
        tables: {
          select: { id: true, name: true, isActive: true, createdAt: true },
          orderBy: { name: 'asc' },
        },
      },
    });
  }

  async updateRestaurant(
    userId: string,
    restaurantId: string,
    dto: UpdateRestaurantDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    return this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: dto,
    });
  }

  async listStaff(userId: string, restaurantId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    return this.prisma.restaurantStaff.findMany({
      where: { restaurantId },
      select: {
        id: true,
        role: true,
        isActive: true,
        createdAt: true,
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createStaff(userId: string, restaurantId: string, dto: CreateStaffDto) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    const password = await bcrypt.hash(dto.password, 12);

    try {
      const newUser = await this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email.toLowerCase(),
          password,
          role: UserRole.MEMBER,
          country: (
            await this.prisma.restaurant.findUniqueOrThrow({
              where: { id: restaurantId },
              select: { country: true },
            })
          ).country,
          staffMemberships: {
            create: { restaurantId, role: dto.role },
          },
        },
        select: {
          id: true,
          name: true,
          email: true,
          staffMemberships: {
            select: { id: true, role: true, isActive: true },
          },
        },
      });
      return newUser;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An account with this email already exists',
        );
      }
      throw error;
    }
  }

  async createCategory(
    userId: string,
    restaurantId: string,
    dto: CreateCategoryDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    try {
      return await this.prisma.menuCategory.create({
        data: { ...dto, restaurantId },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A category with this name already exists');
      }
      throw error;
    }
  }

  async updateCategory(
    userId: string,
    restaurantId: string,
    categoryId: string,
    dto: UpdateCategoryDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    let result: { count: number };
    try {
      result = await this.prisma.menuCategory.updateMany({
        where: { id: categoryId, restaurantId },
        data: dto,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A category with this name already exists');
      }
      throw error;
    }
    if (result.count !== 1) throw new NotFoundException('Category not found');
    return this.prisma.menuCategory.findUniqueOrThrow({
      where: { id: categoryId },
    });
  }

  async createMenuItem(
    userId: string,
    restaurantId: string,
    dto: CreateMenuItemDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    await this.assertCategoryBelongsToRestaurant(dto.categoryId, restaurantId);
    assertMinorAmount(dto.priceMinor);

    return this.prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: dto.categoryId,
        name: dto.name,
        description: dto.description,
        priceMinor: dto.priceMinor,
        price: new Prisma.Decimal(dto.priceMinor).div(100),
        taxRateBps: dto.taxRateBps,
      },
      include: { category: true },
    });
  }

  async updateMenuItem(
    userId: string,
    restaurantId: string,
    menuItemId: string,
    dto: UpdateMenuItemDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    await this.assertCategoryBelongsToRestaurant(dto.categoryId, restaurantId);
    if (dto.priceMinor !== undefined) assertMinorAmount(dto.priceMinor);

    const result = await this.prisma.menuItem.updateMany({
      where: { id: menuItemId, restaurantId },
      data: {
        ...dto,
        ...(dto.priceMinor !== undefined
          ? { price: new Prisma.Decimal(dto.priceMinor).div(100) }
          : {}),
      },
    });
    if (result.count !== 1) throw new NotFoundException('Menu item not found');
    return this.prisma.menuItem.findUniqueOrThrow({
      where: { id: menuItemId },
      include: { category: true },
    });
  }

  async listTables(userId: string, restaurantId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    return this.prisma.restaurantTable.findMany({
      where: { restaurantId },
      select: { id: true, name: true, isActive: true, createdAt: true },
      orderBy: { name: 'asc' },
    });
  }

  async createTable(userId: string, restaurantId: string, dto: CreateTableDto) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    const token = randomBytes(32).toString('base64url');
    try {
      const table = await this.prisma.restaurantTable.create({
        data: {
          restaurantId,
          name: dto.name,
          qrTokenHash: this.hashQrToken(token),
        },
        select: { id: true, name: true, isActive: true },
      });
      return { ...table, qrToken: token, qrUrl: this.qrUrl(token) };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A table with this name already exists');
      }
      throw error;
    }
  }

  async rotateTableQr(userId: string, restaurantId: string, tableId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    const token = randomBytes(32).toString('base64url');
    const updated = await this.prisma.restaurantTable.updateMany({
      where: { id: tableId, restaurantId, isActive: true },
      data: { qrTokenHash: this.hashQrToken(token) },
    });
    if (updated.count !== 1) throw new NotFoundException('Table not found');
    const table = await this.prisma.restaurantTable.findUniqueOrThrow({
      where: { id: tableId },
      select: { id: true, name: true, isActive: true },
    });
    return { ...table, qrToken: token, qrUrl: this.qrUrl(token) };
  }

  async updateTable(
    userId: string,
    restaurantId: string,
    tableId: string,
    dto: UpdateTableDto,
  ) {
    await this.staffAccess.requireMembership(userId, restaurantId, OWNER_ROLE);
    let updated: { count: number };
    try {
      updated = await this.prisma.restaurantTable.updateMany({
        where: { id: tableId, restaurantId },
        data: dto,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('A table with this name already exists');
      }
      throw error;
    }
    if (updated.count !== 1) throw new NotFoundException('Table not found');
    return this.prisma.restaurantTable.findUniqueOrThrow({
      where: { id: tableId },
      select: { id: true, name: true, isActive: true },
    });
  }

  async getPublicMenu(token: string) {
    const table = await this.getTableByQrToken(token);
    const activeSession = await this.prisma.tableSession.findFirst({
      where: { tableId: table.id, status: TableSessionStatus.OPEN },
      select: { id: true },
    });
    const menuItems = await this.prisma.menuItem.findMany({
      where: {
        restaurantId: table.restaurantId,
        isActive: true,
        isAvailable: true,
        OR: [{ categoryId: null }, { category: { isActive: true } }],
      },
      include: { category: true },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });

    return {
      restaurant: {
        id: table.restaurant.id,
        name: table.restaurant.name,
        currencyCode: table.restaurant.currencyCode,
        taxPricingMode: table.restaurant.taxPricingMode,
      },
      table: { id: table.id, name: table.name },
      sessionId: activeSession?.id ?? null,
      menuItems: menuItems.map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        priceMinor: item.priceMinor,
        taxRateBps: item.taxRateBps ?? item.category?.taxRateBps ?? 0,
        category: item.category
          ? { id: item.category.id, name: item.category.name }
          : null,
      })),
    };
  }

  async startGuestSession(token: string) {
    const table = await this.getTableByQrToken(token);
    return this.ensureOpenSession(table);
  }

  async getPublicSession(token: string, sessionId: string) {
    const table = await this.getTableByQrToken(token);
    const session = await this.prisma.tableSession.findFirst({
      where: { id: sessionId, tableId: table.id },
      select: {
        id: true,
        status: true,
        openedAt: true,
        closedAt: true,
        subtotalMinor: true,
        taxMinor: true,
        totalMinor: true,
        taxPricingModeSnapshot: true,
        currencyCodeSnapshot: true,
        table: { select: { name: true } },
        orders: {
          orderBy: { roundNumber: 'asc' },
          select: {
            id: true,
            roundNumber: true,
            status: true,
            autoAccepted: true,
            createdAt: true,
            notes: true,
            rejectionReason: true,
            items: {
              select: {
                id: true,
                itemNameSnapshot: true,
                quantity: true,
                unitPriceMinorSnapshot: true,
                lineSubtotalMinor: true,
                taxRateBpsSnapshot: true,
                taxAmountMinor: true,
              },
            },
          },
        },
        payment: {
          select: { amountMinor: true, method: true, createdAt: true },
        },
      },
    });
    if (!session) throw new NotFoundException('Table session not found');
    return session;
  }

  async submitGuestOrder(token: string, dto: SubmitOrderDto) {
    const table = await this.getTableByQrToken(token);
    const canonicalItems = [...dto.items]
      .sort((a, b) => a.menuItemId.localeCompare(b.menuItemId))
      .map(({ menuItemId, quantity }) => ({ menuItemId, quantity }));
    const requestHash = createHash('sha256')
      .update(
        JSON.stringify({
          items: canonicalItems,
          notes: dto.notes?.trim() || null,
        }),
      )
      .digest('hex');
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "restaurant_tables" WHERE "id" = ${table.id} FOR UPDATE`,
      );
      const session = await tx.tableSession.findFirst({
        where: { id: dto.sessionId, tableId: table.id },
      });
      if (!session) {
        throw new NotFoundException('Table session not found');
      }

      const uniqueKey = {
        sessionId_idempotencyKey: {
          sessionId: session.id,
          idempotencyKey: dto.idempotencyKey,
        },
      };
      const existing = await tx.diningOrder.findUnique({
        where: uniqueKey,
        include: { items: true },
      });
      if (existing) {
        if (existing.requestHash !== requestHash) {
          throw new ConflictException(
            'Idempotency key was already used with a different order',
          );
        }
        return { sessionId: session.id, order: existing, duplicate: true };
      }

      if (session.status !== TableSessionStatus.OPEN) {
        throw new ConflictException('This table session is already closed');
      }

      const menuItems = await tx.menuItem.findMany({
        where: {
          id: { in: dto.items.map((item) => item.menuItemId) },
          restaurantId: table.restaurantId,
          isActive: true,
          isAvailable: true,
        },
        include: { category: true },
      });
      if (menuItems.length !== dto.items.length) {
        throw new BadRequestException('One or more menu items are unavailable');
      }

      const itemById = new Map(menuItems.map((item) => [item.id, item]));
      const orderItems = dto.items.map((line) => {
        const menuItem = itemById.get(line.menuItemId);
        if (!menuItem)
          throw new BadRequestException('Menu item is unavailable');
        const lineSubtotalMinor = menuItem.priceMinor * line.quantity;
        assertMinorAmount(lineSubtotalMinor);
        return {
          menuItemId: menuItem.id,
          itemNameSnapshot: menuItem.name,
          quantity: line.quantity,
          unitPriceMinorSnapshot: menuItem.priceMinor,
          taxRateBpsSnapshot:
            menuItem.taxRateBps ?? menuItem.category?.taxRateBps ?? 0,
          lineSubtotalMinor,
        };
      });
      const highestRound = await tx.diningOrder.aggregate({
        where: { sessionId: session.id },
        _max: { roundNumber: true },
      });
      const autoAccepted = table.restaurant.autoAcceptOrders;
      const now = new Date();
      const order = await tx.diningOrder.create({
        data: {
          sessionId: session.id,
          roundNumber: (highestRound._max.roundNumber ?? 0) + 1,
          idempotencyKey: dto.idempotencyKey,
          requestHash,
          status: autoAccepted
            ? DiningOrderStatus.ACCEPTED
            : DiningOrderStatus.PENDING_APPROVAL,
          autoAccepted,
          notes: dto.notes?.trim() || null,
          ...(autoAccepted ? { approvedAt: now } : {}),
          items: { create: orderItems },
        },
        include: { items: true },
      });
      return { sessionId: session.id, order, duplicate: false };
    });

    if (!result.duplicate) {
      const payload = {
        sessionId: result.sessionId,
        orderId: result.order.id,
        status: result.order.status,
      };
      this.events.notifyRestaurant(
        table.restaurantId,
        'order:created',
        payload,
      );
      this.events.notifySession(result.sessionId, 'session:updated', payload);
    }
    return {
      sessionId: result.sessionId,
      duplicate: result.duplicate,
      order: {
        id: result.order.id,
        roundNumber: result.order.roundNumber,
        status: result.order.status,
        autoAccepted: result.order.autoAccepted,
        notes: result.order.notes,
        createdAt: result.order.createdAt,
        items: result.order.items,
      },
    };
  }

  async cancelGuestOrder(token: string, orderId: string) {
    const table = await this.getTableByQrToken(token);
    const order = await this.prisma.diningOrder.findFirst({
      where: {
        id: orderId,
        session: {
          tableId: table.id,
          status: TableSessionStatus.OPEN,
        },
      },
      select: { id: true, sessionId: true, status: true },
    });
    if (!order) throw new NotFoundException('Pending order not found');
    if (order.status !== DiningOrderStatus.PENDING_APPROVAL) {
      throw new ConflictException('Only pending orders can be cancelled');
    }
    const updated = await this.prisma.diningOrder.updateMany({
      where: {
        id: order.id,
        status: DiningOrderStatus.PENDING_APPROVAL,
      },
      data: { status: DiningOrderStatus.CANCELLED },
    });
    if (updated.count !== 1) {
      throw new ConflictException(
        'Order status changed; refresh and try again',
      );
    }
    this.notifyOrderUpdated(table.restaurantId, order.sessionId, order.id);
    return { id: order.id, status: DiningOrderStatus.CANCELLED };
  }

  async getPaidBill(token: string, sessionId: string) {
    const table = await this.getTableByQrToken(token);
    const session = await this.prisma.tableSession.findFirst({
      where: {
        id: sessionId,
        tableId: table.id,
        status: TableSessionStatus.CLOSED,
      },
      select: {
        id: true,
        status: true,
        openedAt: true,
        closedAt: true,
        subtotalMinor: true,
        taxMinor: true,
        totalMinor: true,
        taxPricingModeSnapshot: true,
        currencyCodeSnapshot: true,
        restaurant: { select: { name: true, currencyCode: true } },
        table: { select: { name: true } },
        orders: {
          where: {
            status: {
              notIn: [DiningOrderStatus.CANCELLED, DiningOrderStatus.REJECTED],
            },
          },
          orderBy: { roundNumber: 'asc' },
          select: {
            id: true,
            roundNumber: true,
            status: true,
            autoAccepted: true,
            createdAt: true,
            items: {
              select: {
                id: true,
                itemNameSnapshot: true,
                quantity: true,
                unitPriceMinorSnapshot: true,
                lineSubtotalMinor: true,
                taxRateBpsSnapshot: true,
                taxAmountMinor: true,
              },
            },
          },
        },
        payment: {
          select: { amountMinor: true, method: true, createdAt: true },
        },
      },
    });
    if (!session) throw new NotFoundException('Paid bill not found');
    return session;
  }

  async listRestaurantOrders(userId: string, restaurantId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId);
    return this.prisma.diningOrder.findMany({
      where: { session: { restaurantId } },
      select: {
        id: true,
        roundNumber: true,
        status: true,
        autoAccepted: true,
        notes: true,
        rejectionReason: true,
        createdAt: true,
        updatedAt: true,
        approvedAt: true,
        items: true,
        session: {
          select: {
            id: true,
            status: true,
            table: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async approveOrder(
    userId: string,
    restaurantId: string,
    orderId: string,
    dto: RejectOrderDto,
    accept: boolean,
  ) {
    const membership = await this.staffAccess.requireMembership(
      userId,
      restaurantId,
      APPROVER_ROLES,
    );
    const order = await this.prisma.diningOrder.findFirst({
      where: { id: orderId, session: { restaurantId } },
      select: { id: true, sessionId: true, status: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (order.status !== DiningOrderStatus.PENDING_APPROVAL) {
      throw new ConflictException(
        'Only pending orders can be approved or rejected',
      );
    }

    const status = accept
      ? DiningOrderStatus.ACCEPTED
      : DiningOrderStatus.REJECTED;
    const changed = await this.prisma.diningOrder.updateMany({
      where: { id: orderId, status: DiningOrderStatus.PENDING_APPROVAL },
      data: {
        status,
        approvedAt: new Date(),
        approvedByUserId: membership.userId,
        ...(!accept && dto.reason?.trim()
          ? { rejectionReason: dto.reason.trim() }
          : {}),
      },
    });
    if (changed.count !== 1) {
      throw new ConflictException(
        'Order status changed; refresh and try again',
      );
    }
    this.notifyOrderUpdated(restaurantId, order.sessionId, orderId);
    return this.prisma.diningOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        id: true,
        roundNumber: true,
        status: true,
        autoAccepted: true,
        notes: true,
        rejectionReason: true,
        createdAt: true,
        items: true,
      },
    });
  }

  async updateOrderStatus(
    userId: string,
    restaurantId: string,
    orderId: string,
    dto: UpdateDiningOrderStatusDto,
  ) {
    const membership = await this.staffAccess.requireMembership(
      userId,
      restaurantId,
      ALL_STAFF_ROLES,
    );
    const order = await this.prisma.diningOrder.findFirst({
      where: { id: orderId, session: { restaurantId } },
      select: { id: true, sessionId: true, status: true },
    });
    if (!order) throw new NotFoundException('Order not found');

    const allowed =
      (dto.status === DiningOrderStatus.PREPARING &&
        order.status === DiningOrderStatus.ACCEPTED &&
        (membership.role === StaffRole.OWNER_ADMIN ||
          membership.role === StaffRole.KITCHEN)) ||
      (dto.status === DiningOrderStatus.READY &&
        order.status === DiningOrderStatus.PREPARING &&
        (membership.role === StaffRole.OWNER_ADMIN ||
          membership.role === StaffRole.KITCHEN)) ||
      (dto.status === DiningOrderStatus.SERVED &&
        order.status === DiningOrderStatus.READY &&
        (membership.role === StaffRole.OWNER_ADMIN ||
          membership.role === StaffRole.WAITER));
    if (!allowed) {
      throw new ForbiddenException(
        'Your role cannot make this order status change',
      );
    }

    const changed = await this.prisma.diningOrder.updateMany({
      where: { id: orderId, status: order.status },
      data: { status: dto.status },
    });
    if (changed.count !== 1) {
      throw new ConflictException(
        'Order status changed; refresh and try again',
      );
    }
    this.notifyOrderUpdated(restaurantId, order.sessionId, orderId);
    return this.prisma.diningOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: {
        id: true,
        roundNumber: true,
        status: true,
        autoAccepted: true,
        notes: true,
        rejectionReason: true,
        createdAt: true,
        items: true,
      },
    });
  }

  async listOpenSessions(userId: string, restaurantId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId, [
      StaffRole.OWNER_ADMIN,
      StaffRole.CASHIER,
    ]);
    const sessions = await this.prisma.tableSession.findMany({
      where: { restaurantId, status: TableSessionStatus.OPEN },
      include: {
        restaurant: {
          select: { currencyCode: true, taxPricingMode: true },
        },
        table: { select: { id: true, name: true } },
        orders: {
          orderBy: { roundNumber: 'asc' },
          include: { items: true },
        },
      },
      orderBy: { openedAt: 'asc' },
    });
    return sessions.map((session) => {
      const inclusive =
        session.restaurant.taxPricingMode === TaxPricingMode.INCLUSIVE;
      let listedAmountMinor = 0;
      let taxPreviewMinor = 0;
      for (const order of session.orders) {
        if (
          order.status === DiningOrderStatus.CANCELLED ||
          order.status === DiningOrderStatus.REJECTED
        ) {
          continue;
        }
        for (const item of order.items) {
          listedAmountMinor += item.lineSubtotalMinor;
          taxPreviewMinor += calculateTaxMinor(
            item.lineSubtotalMinor,
            item.taxRateBpsSnapshot,
            inclusive,
          );
        }
      }
      const subtotalPreviewMinor = inclusive
        ? listedAmountMinor - taxPreviewMinor
        : listedAmountMinor;
      const totalPreviewMinor = inclusive
        ? listedAmountMinor
        : listedAmountMinor + taxPreviewMinor;
      assertMinorAmount(subtotalPreviewMinor);
      assertMinorAmount(taxPreviewMinor);
      assertMinorAmount(totalPreviewMinor);
      const { restaurant, ...rest } = session;
      return {
        ...rest,
        currencyCode: restaurant.currencyCode,
        taxPricingMode: restaurant.taxPricingMode,
        subtotalPreviewMinor,
        taxPreviewMinor,
        totalPreviewMinor,
      };
    });
  }

  async settleSession(userId: string, restaurantId: string, sessionId: string) {
    await this.staffAccess.requireMembership(userId, restaurantId, [
      StaffRole.OWNER_ADMIN,
      StaffRole.CASHIER,
    ]);

    const closedSession = await this.prisma.$transaction(async (tx) => {
      const sessionRef = await tx.tableSession.findFirst({
        where: {
          id: sessionId,
          restaurantId,
          status: TableSessionStatus.OPEN,
        },
        select: { id: true, tableId: true },
      });
      if (!sessionRef)
        throw new NotFoundException('Open table session not found');
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "restaurant_tables" WHERE "id" = ${sessionRef.tableId} FOR UPDATE`,
      );
      const session = await tx.tableSession.findUnique({
        where: { id: sessionRef.id },
        include: {
          restaurant: {
            select: { currencyCode: true, taxPricingMode: true },
          },
          orders: {
            include: { items: true },
          },
        },
      });
      if (!session || session.status !== TableSessionStatus.OPEN) {
        throw new ConflictException('Table session is already closed');
      }

      const unfinished = session.orders.some(
        (order) =>
          order.status === DiningOrderStatus.PENDING_APPROVAL ||
          order.status === DiningOrderStatus.ACCEPTED ||
          order.status === DiningOrderStatus.PREPARING ||
          order.status === DiningOrderStatus.READY,
      );
      if (unfinished) {
        throw new ConflictException(
          'All orders must be served or cancelled before settlement',
        );
      }
      const billableOrders = session.orders.filter(
        (order) =>
          order.status !== DiningOrderStatus.CANCELLED &&
          order.status !== DiningOrderStatus.REJECTED,
      );
      if (billableOrders.length === 0) {
        throw new BadRequestException(
          'Cannot settle a session without completed orders',
        );
      }

      const inclusive =
        session.restaurant.taxPricingMode === TaxPricingMode.INCLUSIVE;
      let listedAmountMinor = 0;
      let taxMinor = 0;
      for (const order of billableOrders) {
        for (const item of order.items) {
          listedAmountMinor += item.lineSubtotalMinor;
          taxMinor += calculateTaxMinor(
            item.lineSubtotalMinor,
            item.taxRateBpsSnapshot,
            inclusive,
          );
          assertMinorAmount(listedAmountMinor);
          assertMinorAmount(taxMinor);
          await tx.diningOrderItem.update({
            where: { id: item.id },
            data: {
              taxAmountMinor: calculateTaxMinor(
                item.lineSubtotalMinor,
                item.taxRateBpsSnapshot,
                inclusive,
              ),
            },
          });
        }
      }
      const subtotalMinor = inclusive
        ? listedAmountMinor - taxMinor
        : listedAmountMinor;
      const totalMinor = inclusive
        ? listedAmountMinor
        : listedAmountMinor + taxMinor;
      assertMinorAmount(subtotalMinor);
      assertMinorAmount(totalMinor);

      const payment = await tx.sessionPayment.create({
        data: {
          sessionId: session.id,
          amountMinor: totalMinor,
          method: SessionPaymentMethod.CASH,
          recordedByUserId: userId,
        },
      });
      const updated = await tx.tableSession.update({
        where: { id: session.id },
        data: {
          status: TableSessionStatus.CLOSED,
          closedAt: new Date(),
          closedByUserId: userId,
          subtotalMinor,
          taxMinor,
          totalMinor,
          taxPricingModeSnapshot: session.restaurant.taxPricingMode,
          currencyCodeSnapshot: session.restaurant.currencyCode,
        },
        include: {
          table: { select: { name: true } },
          orders: { include: { items: true } },
          payment: true,
        },
      });
      return { ...updated, payment };
    });

    this.events.notifyRestaurant(restaurantId, 'session:closed', {
      sessionId,
      tableId: closedSession.tableId,
    });
    this.events.notifySession(sessionId, 'session:closed', {
      sessionId,
      status: TableSessionStatus.CLOSED,
      subtotalMinor: closedSession.subtotalMinor,
      taxMinor: closedSession.taxMinor,
      totalMinor: closedSession.totalMinor,
      currencyCodeSnapshot: closedSession.currencyCodeSnapshot,
    });
    return closedSession;
  }

  async getDailySales(userId: string, restaurantId: string, date?: string) {
    const membership = await this.staffAccess.requireMembership(
      userId,
      restaurantId,
      [StaffRole.OWNER_ADMIN, StaffRole.CASHIER],
    );
    const restaurant = membership.restaurant;
    const reportDate = date ?? this.localDate(new Date(), restaurant.timezone);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(reportDate) ||
      this.addDate(reportDate, 0) !== reportDate
    ) {
      throw new BadRequestException('Date must use YYYY-MM-DD format');
    }
    const start = this.localDateToUtc(reportDate, restaurant.timezone);
    const end = this.localDateToUtc(
      this.addDate(reportDate, 1),
      restaurant.timezone,
    );
    const payments = await this.prisma.sessionPayment.findMany({
      where: {
        createdAt: { gte: start, lt: end },
        session: { restaurantId },
      },
      include: { session: { include: { orders: true } } },
    });
    return {
      date: reportDate,
      currencyCode: restaurant.currencyCode,
      totalSalesMinor: payments.reduce(
        (sum, payment) => sum + payment.amountMinor,
        0,
      ),
      closedSessions: payments.length,
      orders: payments.reduce(
        (sum, payment) =>
          sum +
          payment.session.orders.filter(
            (order) =>
              order.status !== DiningOrderStatus.CANCELLED &&
              order.status !== DiningOrderStatus.REJECTED,
          ).length,
        0,
      ),
      paymentMethods: [
        {
          method: SessionPaymentMethod.CASH,
          totalMinor: payments.reduce(
            (sum, payment) => sum + payment.amountMinor,
            0,
          ),
          count: payments.length,
        },
      ],
    };
  }

  private async assertCategoryBelongsToRestaurant(
    categoryId: string | undefined,
    restaurantId: string,
  ) {
    if (!categoryId) return;
    const category = await this.prisma.menuCategory.findFirst({
      where: { id: categoryId, restaurantId },
      select: { id: true },
    });
    if (!category)
      throw new BadRequestException(
        'Category does not belong to this restaurant',
      );
  }

  private async getTableByQrToken(token: string) {
    if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
      throw new NotFoundException('QR code not found');
    }
    const table = await this.prisma.restaurantTable.findFirst({
      where: {
        qrTokenHash: this.hashQrToken(token),
        isActive: true,
        restaurant: { isActive: true },
      },
      include: { restaurant: true },
    });
    if (!table) throw new NotFoundException('QR code not found');
    return table;
  }

  private async ensureOpenSession(table: { id: string; restaurantId: string }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw(
        Prisma.sql`SELECT "id" FROM "restaurant_tables" WHERE "id" = ${table.id} FOR UPDATE`,
      );
      const activeSession = await tx.tableSession.findFirst({
        where: { tableId: table.id, status: TableSessionStatus.OPEN },
      });
      return (
        activeSession ??
        tx.tableSession.create({
          data: { tableId: table.id, restaurantId: table.restaurantId },
        })
      );
    });
  }

  private hashQrToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private qrUrl(token: string) {
    const frontendUrl = this.config.get<string>(
      'FRONTEND_URL',
      'http://localhost:3001',
    );
    return `${frontendUrl.replace(/\/$/, '')}/qr/${token}`;
  }

  private notifyOrderUpdated(
    restaurantId: string,
    sessionId: string,
    orderId: string,
  ) {
    const payload = { orderId, sessionId };
    this.events.notifyRestaurant(restaurantId, 'order:updated', payload);
    this.events.notifySession(sessionId, 'session:updated', payload);
  }

  private localDate(date: Date, timezone: string) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    return `${values.year}-${values.month}-${values.day}`;
  }

  private localDateToUtc(date: string, timezone: string) {
    const [year, month, day] = date.split('-').map(Number);
    const target = Date.UTC(year, month - 1, day);
    let guess = target;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(new Date(guess));
      const values = Object.fromEntries(
        parts.map((part) => [part.type, Number(part.value)]),
      );
      const represented = Date.UTC(
        values.year,
        values.month - 1,
        values.day,
        values.hour,
        values.minute,
        values.second,
      );
      guess += target - represented;
    }
    return new Date(guess);
  }

  private addDate(date: string, days: number) {
    const [year, month, day] = date.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + days));
    return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, '0')}-${String(next.getUTCDate()).padStart(2, '0')}`;
  }
}
