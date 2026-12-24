import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, StaffRole, UserRole } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createHash } from 'node:crypto';
import { PrismaService } from '../common/prisma/prisma.service';
import { orConflict } from '../common/prisma/unique';
import {
  AcceptInviteDto,
  ChangePasswordDto,
  LoginDto,
  NewRestaurantDto,
  RegisterDto,
  ResetPasswordDto,
} from './dto';
import { HASH_ROUNDS } from './hash-rounds';
import { PasswordResetService } from './password-reset.service';
import { TokensService } from './tokens.service';

const EMAIL_TAKEN = 'An account with this email already exists';
// Compared against when the email is unknown, so both cases take equally long.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', HASH_ROUNDS);

const WITH_MEMBERSHIPS = {
  staffMemberships: {
    where: { isActive: true, restaurant: { isActive: true } },
    orderBy: { createdAt: 'asc' },
    include: { restaurant: { select: { name: true } } },
  },
} satisfies Prisma.UserInclude;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: TokensService,
    private readonly resets: PasswordResetService,
  ) {}

  async register(dto: RegisterDto) {
    const password = await bcrypt.hash(dto.password, HASH_ROUNDS);
    const user = await orConflict(
      this.prisma.user.create({
        data: {
          name: dto.name,
          email: dto.email,
          password,
          role: UserRole.MEMBER,
          staffMemberships: { create: this.ownedRestaurant(dto) },
        },
      }),
      EMAIL_TAKEN,
    );
    return this.session(user.id);
  }

  async createRestaurant(userId: string, dto: NewRestaurantDto) {
    const membership = await this.prisma.restaurantStaff.create({
      data: {
        user: { connect: { id: userId } },
        ...this.ownedRestaurant(dto),
      },
    });
    return { restaurantId: membership.restaurantId };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    const valid = await bcrypt.compare(
      dto.password,
      user?.password ?? DUMMY_HASH,
    );
    if (!user || !valid) {
      throw new UnauthorizedException('Email or password is incorrect');
    }
    return this.session(user.id);
  }

  async refresh(refreshToken: string) {
    const user = await this.tokens.verify(refreshToken, 'refresh');
    return this.session(user.id);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: WITH_MEMBERSHIPS,
    });
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      memberships: user.staffMemberships.map((membership) => ({
        restaurantId: membership.restaurantId,
        restaurantName: membership.restaurant.name,
        role: membership.role,
      })),
    };
  }

  /** Changing the password signs out every other device. */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    if (!(await bcrypt.compare(dto.currentPassword, user.password))) {
      throw new BadRequestException('Your current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        password: await bcrypt.hash(dto.newPassword, HASH_ROUNDS),
        tokenVersion: { increment: 1 },
        passwordResets: { deleteMany: {} },
      },
    });
    return this.session(userId);
  }

  async resetPassword(dto: ResetPasswordDto) {
    return this.session(await this.resets.reset(dto.token, dto.password));
  }

  async getInvite(token: string) {
    const invite = await this.findInvite(token);
    return {
      name: invite.name,
      role: invite.role,
      restaurantName: invite.restaurant.name,
    };
  }

  /**
   * Joins a restaurant. A new email creates an account; an existing one must
   * prove ownership with its password before the membership is added.
   */
  async acceptInvite(token: string, dto: AcceptInviteDto) {
    const invite = await this.findInvite(token);
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existing && !(await bcrypt.compare(dto.password, existing.password))) {
      throw new UnauthorizedException(
        'This email already has an account. Enter its password to join.',
      );
    }
    const password = existing
      ? existing.password
      : await bcrypt.hash(dto.password, HASH_ROUNDS);

    const userId = await orConflict(
      this.prisma.$transaction(async (tx) => {
        const claimed = await tx.staffInvite.updateMany({
          where: { id: invite.id, acceptedAt: null },
          data: { acceptedAt: new Date() },
        });
        if (claimed.count !== 1) {
          throw new ConflictException('This invite has already been used');
        }
        const user =
          existing ??
          (await tx.user.create({
            data: {
              name: dto.name,
              email: dto.email,
              password,
              role: UserRole.MEMBER,
            },
          }));
        const key = { restaurantId: invite.restaurantId, userId: user.id };
        const current = await tx.restaurantStaff.findUnique({
          where: { restaurantId_userId: key },
        });
        if (current?.isActive) {
          throw new ConflictException('You are already on this team');
        }
        await tx.restaurantStaff.upsert({
          where: { restaurantId_userId: key },
          create: { ...key, role: invite.role },
          update: { role: invite.role, isActive: true },
        });
        return user.id;
      }),
      EMAIL_TAKEN,
    );
    return this.session(userId);
  }

  private ownedRestaurant(dto: NewRestaurantDto) {
    return {
      role: StaffRole.OWNER_ADMIN,
      restaurant: {
        create: {
          name: dto.restaurantName,
          currencyCode: dto.currencyCode,
          timezone: dto.timezone,
        },
      },
    };
  }

  private async findInvite(token: string) {
    const invite = await this.prisma.staffInvite.findUnique({
      where: { tokenHash: createHash('sha256').update(token).digest('hex') },
      include: { restaurant: { select: { name: true, isActive: true } } },
    });
    if (
      !invite ||
      invite.acceptedAt ||
      invite.expiresAt < new Date() ||
      !invite.restaurant.isActive
    ) {
      throw new NotFoundException(
        'This invite has expired or was already used. Ask for a new link.',
      );
    }
    return invite;
  }

  private async session(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
    });
    return {
      ...(await this.tokens.issue(user)),
      user: await this.me(userId),
    };
  }
}
