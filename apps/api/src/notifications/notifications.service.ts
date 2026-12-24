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
import { buildCalendar } from './calendar.js';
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

/** Démo telle qu'elle est chargée pour le rappel et l'e-mail du matin. */
export const DEMO_INCLUDE = {
  slot: true,
  request: { include: { product: { select: { name: true } } } },
} as const;
export type NotifiedDemo = Prisma.AppointmentGetPayload<{
  include: typeof DEMO_INCLUDE;
}>;

const DEMO = {
  fr: {
    summary: (product?: string | null) =>
      product ? `Démo Pariso Tech : ${product}` : 'Démo Pariso Tech',
    description: (channel: string, ref: string) =>
      `Démo réservée sur le site de Pariso Tech. Nous vous contactons par ${channel} à l'heure prévue.\nRéférence : ${ref}`,
    file: 'demo-pariso-tech.ics',
    reminderSubject: (date: string) => `Rappel : votre démo Pariso Tech le ${date}`,
    reminderTitle: 'Rappel de votre démo',
    reminder: (name: string, date: string, channel: string) =>
      `Bonjour ${name},\n\nPetit rappel : votre démo est prévue le ${date} (heure de Conakry). Nous vous contacterons par ${channel}.\n\nUn empêchement ? Répondez simplement à cet e-mail.`,
    calendar: 'Le fichier joint ajoute la démo à votre agenda.',
    reference: 'Référence',
  },
  en: {
    summary: (product?: string | null) =>
      product ? `Pariso Tech demo: ${product}` : 'Pariso Tech demo',
    description: (channel: string, ref: string) =>
      `Demo booked on the Pariso Tech website. We will contact you by ${channel} at the scheduled time.\nReference: ${ref}`,
    file: 'pariso-tech-demo.ics',
    reminderSubject: (date: string) => `Reminder: your Pariso Tech demo on ${date}`,
    reminderTitle: 'Your demo reminder',
    reminder: (name: string, date: string, channel: string) =>
      `Hello ${name},\n\nA quick reminder: your demo is scheduled for ${date} (Conakry time). We will contact you by ${channel}.\n\nCan't make it? Just reply to this email.`,
    calendar: 'The attached file adds the demo to your calendar.',
    reference: 'Reference',
  },
} as const;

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
  async settings() {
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
      attachments: request.appointment
        ? [
            this.demoCalendar(
              {
                id: request.appointment.id,
                slot: request.appointment.slot,
                request: { ...request, product: request.product },
              },
              locale,
            ),
          ]
        : undefined,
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

  /** Pièce jointe .ics d'une démo, dans la langue du client. */
  demoCalendar(
    demo: Pick<NotifiedDemo, 'id' | 'slot'> & {
      request: Pick<NotifiedDemo['request'], 'id' | 'channel'> & {
        product: { name: string } | null;
      };
    },
    locale: Locale,
  ) {
    const t = DEMO[locale];
    return {
      filename: t.file,
      contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
      content: buildCalendar({
        uid: `${demo.id}@pariso.tech`,
        start: demo.slot.startsAt,
        end: demo.slot.endsAt,
        summary: t.summary(demo.request.product?.name),
        description: t.description(
          CHANNEL_LABELS[locale][demo.request.channel],
          requestReference(demo.request.id),
        ),
        url: this.config.get('PUBLIC_SITE_URL', { infer: true }),
      }),
    };
  }

  /** Rappel au client, la veille de sa démo. */
  async sendDemoReminder(demo: NotifiedDemo) {
    const { request } = demo;
    if (!request.email) return;
    const locale: Locale = resolveLocale(request.locale);
    const t = DEMO[locale];
    const date = formatDate(demo.slot.startsAt, locale);
    const paragraphs = [
      t.reminder(request.fullName, date, CHANNEL_LABELS[locale][request.channel]),
      t.calendar,
      `${t.reference} : ${requestReference(request.id)}`,
    ];
    const { replyTo } = await this.settings();
    await this.mailer.send({
      to: request.email,
      replyTo,
      subject: t.reminderSubject(date),
      html: layout(
        t.reminderTitle,
        paragraphs
          .map(
            (p) =>
              `<p style="white-space:pre-wrap;margin:0 0 12px">${escapeForHtml(p)}</p>`,
          )
          .join(''),
      ),
      text: paragraphs.join('\n\n'),
      attachments: [this.demoCalendar(demo, locale)],
    });
  }

  /** E-mail du matin à l'équipe : les démos de la journée. */
  async sendDemoDigest(demos: NotifiedDemo[]) {
    const to =
      (await this.settings()).alertEmail ??
      this.config.get('ALERT_EMAIL', { infer: true });
    if (!to || demos.length === 0) return false;
    const time = (date: Date) =>
      new Intl.DateTimeFormat('fr-FR', {
        timeStyle: 'short',
        timeZone: 'Africa/Conakry',
      }).format(date);
    const blocks = demos.map((demo) => {
      const r = demo.request;
      const entries: [string, unknown][] = [
        ['Heure', time(demo.slot.startsAt)],
        ['Nom', r.fullName],
        ['Entreprise', r.companyName],
        ['Application', r.product?.name],
        ['Répondre par', CHANNEL_LABELS.fr[r.channel]],
        ['Téléphone', r.phone],
        ['E-mail', r.email],
        ['Référence', requestReference(r.id)],
      ];
      return entries;
    });
    const backoffice = this.config.get('BACKOFFICE_URL', { infer: true });
    const count = demos.length;
    const title =
      count === 1 ? 'Une démo aujourd’hui' : `${count} démos aujourd’hui`;
    await this.mailer.send({
      to,
      subject: `Pariso Tech : ${title.toLowerCase()}`,
      html: layout(
        title,
        blocks
          .map((entries) => `<div style="margin:0 0 20px">${rows(entries)}</div>`)
          .join('') +
          (backoffice ? button('Ouvrir le back office', backoffice) : ''),
      ),
      text: blocks.map((entries) => textRows(entries)).join('\n\n'),
    });
    return true;
  }
}
