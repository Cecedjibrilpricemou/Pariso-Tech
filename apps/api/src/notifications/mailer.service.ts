import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { brandIconName, UPLOADS_URL_PREFIX } from '../media/media.constants.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { LOGO_END, LOGO_START } from './templates.js';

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
  private readonly siteUrl: string;

  constructor(
    config: ConfigService<EnvironmentVariables, true>,
    private readonly prisma: PrismaService,
  ) {
    this.siteUrl = config
      .get('PUBLIC_SITE_URL', { infer: true })
      .replace(/\/+$/, '');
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
    const html = await this.withLogo(mail.html);
    await this.transport.sendMail({ from: this.from, ...mail, html });
    if (!this.delivers) {
      this.logger.log(
        `E-mail non envoyé (SMTP absent) → ${mail.to} : ${mail.subject}`,
      );
    }
  }

  /**
   * Remplace le P du bandeau par le logo du site (icône PNG), s'il y en a
   * un. Sans logo, ou si la lecture échoue, l'e-mail garde son P.
   */
  async withLogo(html: string) {
    const start = html.indexOf(LOGO_START);
    const end = html.indexOf(LOGO_END);
    if (start === -1 || end === -1) return html;
    const row = await this.prisma.setting
      .findUnique({ where: { key: 'brand' } })
      .catch(() => null);
    const id = (row?.value as { logo?: unknown } | null)?.logo;
    if (typeof id !== 'string') return html;
    const media = await this.prisma.media
      .count({ where: { id, isPrivate: false } })
      .catch(() => 0);
    if (!media) return html;
    const src = `${this.siteUrl}${UPLOADS_URL_PREFIX}/${brandIconName(id)}`;
    const img = `<img src="${src}" width="28" height="28" alt="" style="display:inline-block;width:28px;height:28px;border-radius:4px;margin-right:8px;vertical-align:middle;border:0">`;
    return html.slice(0, start) + img + html.slice(end + LOGO_END.length);
  }
}
