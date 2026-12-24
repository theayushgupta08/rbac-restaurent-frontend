import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, StaffRole } from '@prisma/client';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { frontendOrigins } from '../common/env';
import { PrismaService } from '../common/prisma/prisma.service';
import { orConflict } from '../common/prisma/unique';
import {
  CreateCategoryDto,
  CreateInviteDto,
  CreateMenuItemDto,
  UpdateCategoryDto,
  UpdateMemberDto,
  UpdateMenuItemDto,
  UpdateRestaurantDto,
  UpdateTableDto,
} from './dto';
import { EventsGateway } from './events.gateway';
import { detectImageType } from './image-type';
import { StaffAccessService } from './staff-access.service';
import { TableQrService } from './table-qr.service';

const OWNER = [StaffRole.OWNER_ADMIN];
const INVITE_DAYS = 7;
const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true });

/** Restaurant profile, menu, tables and team. */
@Injectable()
export class ManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: StaffAccessService,
    private readonly events: EventsGateway,
    private readonly tableQr: TableQrService,
  ) {}

  // Restaurant

  async getRestaurant(userId: string, restaurantId: string) {
    const { role } = await this.access.requireMembership(userId, restaurantId);
    const restaurant = await this.prisma.restaurant.findUniqueOrThrow({
      where: { id: restaurantId },
      select: {
        id: true,
        name: true,
        currencyCode: true,
        timezone: true,
        taxPricingMode: true,
        autoAcceptOrders: true,
        address: true,
        phone: true,
        taxId: true,
        upiId: true,
      },
    });
    return { ...restaurant, role };
  }

  async updateRestaurant(
    userId: string,
    restaurantId: string,
    dto: UpdateRestaurantDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.prisma.restaurant.update({
      where: { id: restaurantId },
      data: dto,
    });
    this.events.notifyMenu(restaurantId);
    return this.getRestaurant(userId, restaurantId);
  }

  // Menu

  async getMenu(userId: string, restaurantId: string) {
    await this.access.requireMembership(userId, restaurantId);
    const [categories, items] = await Promise.all([
      this.prisma.menuCategory.findMany({
        where: { restaurantId },
        select: {
          id: true,
          name: true,
          taxRateBps: true,
          sortOrder: true,
          isActive: true,
        },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      }),
      this.prisma.menuItem.findMany({
        where: { restaurantId },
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
          isActive: true,
          imageId: true,
        },
        orderBy: { name: 'asc' },
      }),
    ]);
    return { categories, items };
  }

  async createCategory(
    userId: string,
    restaurantId: string,
    dto: CreateCategoryDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const last = await this.prisma.menuCategory.aggregate({
      where: { restaurantId },
      _max: { sortOrder: true },
    });
    const category = await orConflict(
      this.prisma.menuCategory.create({
        data: {
          ...dto,
          restaurantId,
          sortOrder: (last._max.sortOrder ?? -1) + 1,
        },
      }),
      'A category with this name already exists',
    );
    this.events.notifyMenu(restaurantId);
    return category;
  }

  async updateCategory(
    userId: string,
    restaurantId: string,
    id: string,
    dto: UpdateCategoryDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const { count } = await orConflict(
      this.prisma.menuCategory.updateMany({
        where: { id, restaurantId },
        data: dto,
      }),
      'A category with this name already exists',
    );
    if (!count) throw new NotFoundException('Category not found');
    this.events.notifyMenu(restaurantId);
    return { id };
  }

  async reorderCategories(userId: string, restaurantId: string, ids: string[]) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.prisma.$transaction(
      ids.map((id, sortOrder) =>
        this.prisma.menuCategory.updateMany({
          where: { id, restaurantId },
          data: { sortOrder },
        }),
      ),
    );
    this.events.notifyMenu(restaurantId);
    return { ids };
  }

  async deleteCategory(userId: string, restaurantId: string, id: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const items = await this.prisma.menuItem.count({
      where: { categoryId: id, restaurantId },
    });
    if (items) {
      throw new ConflictException(
        'Move or remove the dishes in this category first',
      );
    }
    const { count } = await this.prisma.menuCategory.deleteMany({
      where: { id, restaurantId },
    });
    if (!count) throw new NotFoundException('Category not found');
    this.events.notifyMenu(restaurantId);
    return { id };
  }

  async createItem(
    userId: string,
    restaurantId: string,
    dto: CreateMenuItemDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.assertCategory(dto.categoryId, restaurantId);
    const item = await this.prisma.menuItem.create({
      data: {
        ...dto,
        restaurantId,
        price: new Prisma.Decimal(dto.priceMinor).div(100),
      },
      select: { id: true },
    });
    this.events.notifyMenu(restaurantId);
    return item;
  }

  async updateItem(
    userId: string,
    restaurantId: string,
    id: string,
    dto: UpdateMenuItemDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.assertCategory(dto.categoryId, restaurantId);
    await this.changeItem(restaurantId, id, {
      ...dto,
      ...(dto.priceMinor !== undefined && {
        price: new Prisma.Decimal(dto.priceMinor).div(100),
      }),
    });
    return { id };
  }

  /** The kitchen can mark dishes sold out during service. */
  async setAvailability(
    userId: string,
    restaurantId: string,
    id: string,
    isAvailable: boolean,
  ) {
    await this.access.requireMembership(userId, restaurantId, [
      StaffRole.OWNER_ADMIN,
      StaffRole.KITCHEN,
    ]);
    await this.changeItem(restaurantId, id, { isAvailable });
    return { id, isAvailable };
  }

  async setItemImage(
    userId: string,
    restaurantId: string,
    itemId: string,
    dataBase64: string | null,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const item = await this.prisma.menuItem.findFirst({
      where: { id: itemId, restaurantId },
      select: { id: true, imageId: true },
    });
    if (!item) throw new NotFoundException('Dish not found');

    const imageId = await this.prisma.$transaction(async (tx) => {
      let nextId: string | null = null;
      if (dataBase64) {
        const data = Buffer.from(dataBase64, 'base64');
        const contentType = detectImageType(data);
        if (!contentType) {
          throw new BadRequestException('Use a JPEG, PNG or WebP photo');
        }
        const image = await tx.menuImage.create({
          data: { restaurantId, contentType, data },
          select: { id: true },
        });
        nextId = image.id;
      }
      await tx.menuItem.update({
        where: { id: itemId },
        data: { imageId: nextId },
      });
      if (item.imageId) {
        await tx.menuImage.deleteMany({ where: { id: item.imageId } });
      }
      return nextId;
    });
    this.events.notifyMenu(restaurantId);
    return { id: itemId, imageId };
  }

  async getImage(id: string) {
    const image = await this.prisma.menuImage.findUnique({ where: { id } });
    if (!image) throw new NotFoundException('Image not found');
    return image;
  }

  // Tables

  async listTables(userId: string, restaurantId: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const tables = await this.prisma.restaurantTable.findMany({
      where: { restaurantId },
    });
    return tables.sort(byName).map((table) => ({
      id: table.id,
      name: table.name,
      isActive: table.isActive,
      qrUrl: this.tableQr.url(table),
    }));
  }

  async createTable(userId: string, restaurantId: string, name: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const table = await orConflict(
      this.prisma.restaurantTable.create({
        data: this.newTable(restaurantId, name),
      }),
      'A table with this name already exists',
    );
    this.events.notify('floor:updated', restaurantId);
    return { id: table.id };
  }

  /** Adds `count` tables, continuing the "Table N" numbering. */
  async createTables(userId: string, restaurantId: string, count: number) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const existing = await this.prisma.restaurantTable.findMany({
      where: { restaurantId },
      select: { name: true },
    });
    const highest = Math.max(
      0,
      ...existing.map(({ name }) =>
        Number(/^Table (\d+)$/i.exec(name)?.[1] ?? 0),
      ),
    );
    await orConflict(
      this.prisma.restaurantTable.createMany({
        data: Array.from({ length: count }, (_, index) =>
          this.newTable(restaurantId, `Table ${highest + index + 1}`),
        ),
      }),
      'Some of these table names are already in use',
    );
    this.events.notify('floor:updated', restaurantId);
    return { created: count };
  }

  async updateTable(
    userId: string,
    restaurantId: string,
    id: string,
    dto: UpdateTableDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    if (dto.isActive === false) {
      const occupied = await this.prisma.tableSession.count({
        where: { tableId: id, restaurantId, status: 'OPEN' },
      });
      if (occupied) {
        throw new ConflictException('Close the open bill on this table first');
      }
    }
    const { count } = await orConflict(
      this.prisma.restaurantTable.updateMany({
        where: { id, restaurantId },
        data: dto,
      }),
      'A table with this name already exists',
    );
    if (!count) throw new NotFoundException('Table not found');
    this.events.notify('floor:updated', restaurantId);
    return { id };
  }

  /** Issues a new code. The printed one stops working immediately. */
  async rotateQr(userId: string, restaurantId: string, id: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const table = await this.prisma.restaurantTable.findFirst({
      where: { id, restaurantId },
    });
    if (!table) throw new NotFoundException('Table not found');
    const qrVersion = table.qrVersion + 1;
    const updated = await this.prisma.restaurantTable.update({
      where: { id },
      data: {
        qrVersion,
        qrTokenHash: this.tableQr.hash(this.tableQr.token(id, qrVersion)),
      },
    });
    return { id, qrUrl: this.tableQr.url(updated) };
  }

  // Team

  async listTeam(userId: string, restaurantId: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const [members, invites] = await Promise.all([
      this.prisma.restaurantStaff.findMany({
        where: { restaurantId },
        select: {
          id: true,
          role: true,
          isActive: true,
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.staffInvite.findMany({
        where: {
          restaurantId,
          acceptedAt: null,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, name: true, role: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { members, invites };
  }

  async createInvite(
    userId: string,
    restaurantId: string,
    dto: CreateInviteDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    const token = randomBytes(24).toString('base64url');
    const invite = await this.prisma.staffInvite.create({
      data: {
        ...dto,
        restaurantId,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000),
      },
    });
    return {
      id: invite.id,
      name: invite.name,
      role: invite.role,
      url: `${frontendOrigins()[0]}/join/${token}`,
    };
  }

  async revokeInvite(userId: string, restaurantId: string, id: string) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.prisma.staffInvite.deleteMany({
      where: { id, restaurantId, acceptedAt: null },
    });
    return { id };
  }

  async updateMember(
    userId: string,
    restaurantId: string,
    id: string,
    dto: UpdateMemberDto,
  ) {
    await this.access.requireMembership(userId, restaurantId, OWNER);
    await this.prisma.$transaction(async (tx) => {
      // Serializes owner changes so two of them cannot remove each other.
      await tx.$queryRaw`SELECT "id" FROM "restaurants" WHERE "id" = ${restaurantId} FOR UPDATE`;
      const { count } = await tx.restaurantStaff.updateMany({
        where: { id, restaurantId },
        data: dto,
      });
      if (!count) throw new NotFoundException('Team member not found');
      const owners = await tx.restaurantStaff.count({
        where: { restaurantId, role: StaffRole.OWNER_ADMIN, isActive: true },
      });
      if (!owners) {
        throw new ConflictException('A restaurant needs at least one owner');
      }
    });
    return { id };
  }

  private newTable(restaurantId: string, name: string) {
    const id = randomUUID();
    return {
      id,
      restaurantId,
      name,
      qrTokenHash: this.tableQr.hash(this.tableQr.token(id, 1)),
    };
  }

  private async changeItem(
    restaurantId: string,
    id: string,
    data: Prisma.MenuItemUncheckedUpdateManyInput,
  ) {
    const { count } = await this.prisma.menuItem.updateMany({
      where: { id, restaurantId },
      data,
    });
    if (!count) throw new NotFoundException('Dish not found');
    this.events.notifyMenu(restaurantId);
  }

  private async assertCategory(
    categoryId: string | null | undefined,
    restaurantId: string,
  ) {
    if (!categoryId) return;
    const found = await this.prisma.menuCategory.count({
      where: { id: categoryId, restaurantId },
    });
    if (!found) throw new BadRequestException('Category not found');
  }
}
