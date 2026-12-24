import {
  BadRequestException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { createHash, randomBytes } from 'node:crypto';
import { frontendOrigins } from '../common/env';
import { MailService } from '../common/mail/mail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { HASH_ROUNDS } from './hash-rounds';

const LIFETIME_MS = 3_600_000;
// Stops someone from flooding another person's inbox.
const MAX_OPEN_LINKS = 3;

const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');

@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger('PasswordReset');

  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: MailService,
  ) {}

  /**
   * Answers the same way, and as fast, whether or not the account exists.
   * The work happens after the reply, so failures can only be logged.
   */
  request(email: string) {
    if (!this.mail.available) {
      throw new ServiceUnavailableException(
        'Password reset by email is not set up yet. Contact support.',
      );
    }
    void this.sendLink(email).catch((error: unknown) =>
      this.logger.error(
        'Could not send a reset link',
        error instanceof Error ? error.stack : String(error),
      ),
    );
    return { sent: true };
  }

  /** Sets the password and signs out every device. Returns the user's id. */
  async reset(token: string, newPassword: string) {
    const password = await bcrypt.hash(newPassword, HASH_ROUNDS);
    return this.prisma.$transaction(async (tx) => {
      const link = await tx.passwordReset.findUnique({
        where: { tokenHash: hash(token) },
      });
      // Deleting claims the link, so two requests cannot both use it.
      const claimed =
        link && (await tx.passwordReset.deleteMany({ where: { id: link.id } }));
      if (!link || !claimed?.count || link.expiresAt < new Date()) {
        throw new BadRequestException(
          'This link has expired or was already used. Ask for a new one.',
        );
      }
      await tx.passwordReset.deleteMany({ where: { userId: link.userId } });
      await tx.user.update({
        where: { id: link.userId },
        data: { password, tokenVersion: { increment: 1 } },
      });
      return link.userId;
    });
  }

  private async sendLink(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) return;
    const now = new Date();
    await this.prisma.passwordReset.deleteMany({
      where: { userId: user.id, expiresAt: { lt: now } },
    });
    const open = await this.prisma.passwordReset.count({
      where: { userId: user.id },
    });
    if (open >= MAX_OPEN_LINKS) return;

    const token = randomBytes(32).toString('base64url');
    const { id } = await this.prisma.passwordReset.create({
      data: {
        userId: user.id,
        tokenHash: hash(token),
        expiresAt: new Date(now.getTime() + LIFETIME_MS),
      },
    });
    const url = `${frontendOrigins()[0]}/reset/${token}`;
    const intro =
      'Someone asked to reset the password for your Jeemno account. Open this link to choose a new one:';
    const outro =
      'The link works once, for one hour. If this was not you, ignore this email and your password stays the same.';
    try {
      await this.mail.send({
        to: user.email,
        subject: 'Reset your Jeemno password',
        text: `${intro}\n\n${url}\n\n${outro}\n`,
        html: `<p>${intro}</p><p><a href="${url}">Choose a new password</a></p><p>${outro}</p>`,
      });
    } catch (error) {
      // An email that never left must not count towards the limit.
      await this.prisma.passwordReset.deleteMany({ where: { id } });
      throw error;
    }
  }
}
