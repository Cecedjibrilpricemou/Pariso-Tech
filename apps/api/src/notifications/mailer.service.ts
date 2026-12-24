import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EnvironmentVariables } from '../config/env.validation.js';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  /** Pièces jointes texte, par exemple un fichier calendrier .ics. */
  attachments?: { filename: string; content: string; contentType: string }[];
}

/**
 * Envoi des e-mails par SMTP. Sans SMTP_HOST (développement, tests),
 * les e-mails ne partent pas : ils sont seulement écrits dans les logs.
 */
@Injectable()
export class MailerService {
  private readonly logger = new Logger(MailerService.name);
  private readonly transport: Transporter;
  private readonly from: string;
  readonly delivers: boolean;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    const host = config.get('SMTP_HOST', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.delivers = Boolean(host);
    this.transport = host
      ? nodemailer.createTransport({
          host,
          port: config.get('SMTP_PORT', { infer: true }),
          secure: config.get('SMTP_SECURE', { infer: true }),
          auth: config.get('SMTP_USER', { infer: true })
            ? {
                user: config.get('SMTP_USER', { infer: true }),
                pass: config.get('SMTP_PASSWORD', { infer: true }),
              }
            : undefined,
        })
      : nodemailer.createTransport({ jsonTransport: true });
  }

  async send(mail: Mail) {
    await this.transport.sendMail({ from: this.from, ...mail });
    if (!this.delivers) {
      this.logger.log(
        `E-mail non envoyé (SMTP absent) → ${mail.to} : ${mail.subject}`,
      );
    }
  }
}
