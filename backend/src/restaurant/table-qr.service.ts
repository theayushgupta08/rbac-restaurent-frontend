import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, createHmac } from 'node:crypto';
import { frontendOrigins } from '../common/env';
import { PrismaService } from '../common/prisma/prisma.service';

/**
 * QR tokens are derived from the table id with a server secret. Only the hash
 * is stored, so a database leak reveals no working codes, yet owners can
 * reprint a code at any time without invalidating the one on the table.
 */
@Injectable()
export class TableQrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  token(tableId: string, version: number) {
    const secret =
      this.config.get<string>('QR_SECRET') ||
      this.config.getOrThrow<string>('JWT_SECRET');
    return createHmac('sha256', secret)
      .update(`table-qr:${tableId}:${version}`)
      .digest('base64url');
  }

  hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  /**
   * The table's link, or null when the code predates derived tokens or the
   * secret changed. The printed code keeps working; reprinting needs a new one.
   */
  url(table: { id: string; qrVersion: number; qrTokenHash: string }) {
    const token = this.token(table.id, table.qrVersion);
    return this.hash(token) === table.qrTokenHash
      ? `${frontendOrigins()[0]}/qr/${token}`
      : null;
  }

  async resolve(token: string) {
    const table = /^[A-Za-z0-9_-]{40,60}$/.test(token)
      ? await this.prisma.restaurantTable.findFirst({
          where: {
            qrTokenHash: this.hash(token),
            isActive: true,
            restaurant: { isActive: true },
          },
          include: { restaurant: true },
        })
      : null;
    if (!table) throw new NotFoundException('This QR code is not active');
    return table;
  }
}
