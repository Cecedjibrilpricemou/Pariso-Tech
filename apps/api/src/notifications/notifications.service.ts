import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  type Locale,
  localize,
  resolveLocale,
} from '../common/i18n/localize.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MailerService } from './mailer.service.js';
import { requestReference } from '../requests/reference.js';
import {
  CHANNEL_LABELS,
  REQUEST_TYPE_LABELS,
  button,
  escapeHtml as escapeForHtml,
  formatDate,
  layout,
  rows,
  textRows,
} from './templates.js';

/** Demande telle qu'elle est chargée pour les e-mails. */
export type NotifiedRequest = Prisma.RequestGetPayload<{
  include: {
    service: { select: { title: true } };
    product: { select: { name: true } };
    jobOffer: { select: { title: true } };
    appointment: { include: { slot: true } };
  };
}>;

const CONFIRMATION = {
  fr: {
    subject: (type: string) =>
      `Pariso Tech : votre demande (${type}) est bien reçue`,
    title: 'Votre demande est bien reçue',
    intro: (name: string) =>
      `Bonjour ${name},\n\nMerci pour votre message. Notre équipe l'étudie et vous recontacte rapidement`,
    via: (channel: string) => ` par ${channel}.`,
    demo: (date: string) => `Votre démo est réservée pour le ${date}.`,
    reference: 'Référence',
  },
  en: {
    subject: (type: string) =>
      `Pariso Tech: your ${type.toLowerCase()} request was received`,
    title: 'Your request was received',
    intro: (name: string) =>
      `Hello ${name},\n\nThank you for your message. Our team is reviewing it and will get back to you shortly`,
    via: (channel: string) => ` by ${channel}.`,
    demo: (date: string) => `Your demo is booked for ${date}.`,
    reference: 'Reference',
  },
} as const;

/**
 * E-mails liés aux demandes : alerte à l'administrateur et confirmation
 * à l'internaute. Un échec d'envoi est journalisé et ne fait jamais
 * échouer la demande, déjà enregistrée.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly mailer: MailerService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
    private readonly prisma: PrismaService,
  ) {}

  /** Réglages « Notifications » du back office (vides si jamais enregistrés). */
  private async settings() {
    const row = await this.prisma.setting
      .findUnique({ where: { key: 'notifications' } })
      .catch(() => null);
    const value = (row?.value ?? {}) as { alertEmail?: string; replyTo?: string };
    return {
      alertEmail: value.alertEmail?.trim() || undefined,
      replyTo: value.replyTo?.trim() || undefined,
    };
  }

  async notifyNewRequest(request: NotifiedRequest) {
    const tasks = [this.sendAlert(request)];
    if (request.email) tasks.push(this.sendConfirmation(request));
    const results = await Promise.allSettled(tasks);
    for (const result of results) {
      if (result.status === 'rejected') {
        this.logger.error(
          `E-mail de la demande ${request.id} non envoyé : ${(result.reason as Error).message}`,
        );
      }
    }
  }

  private async sendAlert(request: NotifiedRequest) {
    const to =
      (await this.settings()).alertEmail ??
      this.config.get('ALERT_EMAIL', { infer: true });
    if (!to) return;

    const type = REQUEST_TYPE_LABELS.fr[request.type];
    const entries: [string, unknown][] = [
      ['Type', type],
      ['Nom', request.fullName],
      ['Entreprise', request.companyName],
      ['Répondre par', CHANNEL_LABELS.fr[request.channel]],
      ['E-mail', request.email],
      ['Téléphone', request.phone],
      ['Service', localize(request.service?.title, 'fr')],
      ['Application', request.product?.name],
      ['Offre', localize(request.jobOffer?.title, 'fr')],
      [
        'Démo réservée',
        request.appointment &&
          formatDate(request.appointment.slot.startsAt, 'fr'),
      ],
      ['Message', request.message],
      ['Langue du site', request.locale],
      ['Référence', request.id],
    ];
    const backoffice = this.config.get('BACKOFFICE_URL', { infer: true });

    await this.mailer.send({
      to,
      subject: `Nouvelle demande : ${type} — ${request.fullName}`,
      html: layout(
        `Nouvelle demande : ${type}`,
        rows(entries) +
          (backoffice ? button('Ouvrir dans le back office', backoffice) : ''),
      ),
      text: textRows(entries),
      replyTo: request.email ?? undefined,
    });
  }

  private async sendConfirmation(request: NotifiedRequest) {
    const locale: Locale = resolveLocale(request.locale);
    const t = CONFIRMATION[locale];
    const type = REQUEST_TYPE_LABELS[locale][request.type];
    const paragraphs = [
      t.intro(request.fullName) +
        t.via(CHANNEL_LABELS[locale][request.channel]),
      request.appointment
        ? t.demo(formatDate(request.appointment.slot.startsAt, locale))
        : null,
      `${t.reference} : ${requestReference(request.id)}`,
    ].filter(Boolean) as string[];

    const { replyTo } = await this.settings();
    await this.mailer.send({
      to: request.email!,
      replyTo,
      subject: t.subject(type),
      html: layout(
        t.title,
        paragraphs
          .map(
            (p) =>
              `<p style="white-space:pre-wrap;margin:0 0 12px">${escapeForHtml(p)}</p>`,
          )
          .join('') +
          button(
            'Pariso Tech',
            this.config.get('PUBLIC_SITE_URL', { infer: true }),
          ),
      ),
      text: paragraphs.join('\n\n'),
    });
  }
}
