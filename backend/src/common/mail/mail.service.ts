import { Injectable, Logger } from '@nestjs/common';
import { createTransport, type Transporter } from 'nodemailer';
import { isProduction } from '../env';

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
}

/** Sends email over SMTP. Without SMTP_URL, development prints it instead. */
@Injectable()
export class MailService {
  private readonly logger = new Logger('Mail');
  private readonly from = process.env.MAIL_FROM ?? '';
  private readonly transport: Transporter | null;

  constructor() {
    const url = process.env.SMTP_URL;
    if (url && !this.from) {
      throw new Error('SMTP_URL is set, so MAIL_FROM must be set too.');
    }
    this.transport = url ? createTransport(url) : null;
    if (!url && isProduction()) {
      this.logger.warn('SMTP_URL is not set. Password reset is turned off.');
    }
  }

  /** False when a message could reach nobody. */
  get available() {
    return this.transport !== null || !isProduction();
  }

  async send(mail: Mail) {
    if (this.transport) {
      await this.transport.sendMail({ from: this.from, ...mail });
    } else if (!isProduction()) {
      this.logger.log(`To ${mail.to}: ${mail.subject}\n\n${mail.text}`);
    }
  }
}
