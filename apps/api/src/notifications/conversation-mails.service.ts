import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Locale, resolveLocale } from '../common/i18n/localize.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { MailerService } from './mailer.service.js';
import { NotificationsService } from './notifications.service.js';
import {
  REQUEST_TYPE_LABELS,
  button,
  escapeHtml,
  layout,
  rows,
  textRows,
} from './templates.js';

/** Sujets du formulaire « Écrivez-nous ». */
export const MESSAGE_SUBJECT_LABELS: Record<Locale, Record<string, string>> = {
  fr: {
    QUESTION: 'Question',
    PROJECT: 'Projet',
    PARTNERSHIP: 'Partenariat',
    OTHER: 'Autre',
  },
  en: {
    QUESTION: 'Question',
    PROJECT: 'Project',
    PARTNERSHIP: 'Partnership',
    OTHER: 'Other',
  },
};

/** Conversation telle qu'elle est décrite dans les e-mails. */
export interface MailedConversation {
  kind: 'message' | 'request';
  id: string;
  fullName: string;
  email: string;
  phone?: string | null;
  /** Sujet (message) ou type (demande), en code : QUESTION, DEMO… */
  topic: string;
  locale: string;
  /** Premier message de l'internaute. */
  original?: string | null;
}

const TEXTS = {
  fr: {
    ackSubject: 'Pariso Tech : nous avons bien reçu votre message',
    ackTitle: 'Votre message est bien reçu',
    ack: (name: string) =>
      `Bonjour ${name},\n\nMerci pour votre message. Notre équipe vous répond par e-mail dans les meilleurs délais.`,
    replySubject: (topic: string) => `Pariso Tech : réponse à votre ${topic}`,
    replyTitle: 'Notre réponse',
    hello: (name: string) => `Bonjour ${name},`,
    yourMessage: 'Votre message',
    replyButton: 'Répondre en ligne',
    replyHelp:
      'Vous pouvez aussi répondre directement à cet e-mail. Le lien « Répondre en ligne » reste valable 30 jours.',
    topicWord: (kind: 'message' | 'request') => (kind === 'request' ? 'demande' : 'message'),
  },
  en: {
    ackSubject: 'Pariso Tech: we have received your message',
    ackTitle: 'Your message has been received',
    ack: (name: string) =>
      `Hello ${name},\n\nThank you for your message. Our team will reply by email as soon as possible.`,
    replySubject: (topic: string) => `Pariso Tech: reply to your ${topic}`,
    replyTitle: 'Our reply',
    hello: (name: string) => `Hello ${name},`,
    yourMessage: 'Your message',
    replyButton: 'Reply online',
    replyHelp:
      'You can also reply directly to this email. The “Reply online” link stays valid for 30 days.',
    topicWord: (kind: 'message' | 'request') => (kind === 'request' ? 'request' : 'message'),
  },
} as const;

const paragraph = (text: string) =>
  `<p style="white-space:pre-wrap;margin:0 0 12px">${escapeHtml(text)}</p>`;

const quote = (label: string, text: string) =>
  `<p style="margin:20px 0 4px;color:#6b7280;font-size:13px">${escapeHtml(label)}</p>` +
  `<blockquote style="margin:0;padding:8px 12px;border-left:3px solid #d1d5db;color:#4b5563;white-space:pre-wrap">${escapeHtml(text)}</blockquote>`;

/**
 * E-mails des conversations : messages « Écrivez-nous » et réponses aux demandes.
 * L'alerte à l'équipe a pour adresse de réponse celle de l'internaute : répondre
 * depuis sa boîte mail lui écrit directement.
 */
@Injectable()
export class ConversationMailsService {
  constructor(
    private readonly mailer: MailerService,
    private readonly notifications: NotificationsService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** Lien du back office vers la conversation (si BACKOFFICE_URL est réglé). */
  private backofficeLink(c: MailedConversation) {
    const base = this.config.get('BACKOFFICE_URL', { infer: true });
    if (!base) return null;
    const page = c.kind === 'message' ? 'messages' : 'demandes';
    return `${base.replace(/\/+$/, '')}/${page}/${c.id}`;
  }

  /** Adresse publique de la page de conversation, dans la langue de l'internaute. */
  conversationUrl(token: string, locale: string) {
    const site = this.config
      .get('PUBLIC_SITE_URL', { infer: true })
      .replace(/\/+$/, '');
    const prefix = resolveLocale(locale) === 'en' ? '/en' : '';
    return `${site}${prefix}/conversation/${token}`;
  }

  private topicLabel(c: MailedConversation, locale: Locale) {
    return c.kind === 'message'
      ? MESSAGE_SUBJECT_LABELS[locale][c.topic]
      : REQUEST_TYPE_LABELS[locale][c.topic];
  }

  private async alertTo() {
    return (
      (await this.notifications.settings()).alertEmail ??
      this.config.get('ALERT_EMAIL', { infer: true })
    );
  }

  /** Alerte à l'équipe : nouveau message, ou réponse de l'internaute depuis son lien. */
  async alertTeam(c: MailedConversation, content: string, isReply: boolean) {
    const to = await this.alertTo();
    if (!to) return;
    const topic = this.topicLabel(c, 'fr');
    const title = isReply
      ? `Nouvelle réponse de ${c.fullName}`
      : `Nouveau message : ${topic}`;
    const entries: [string, unknown][] = [
      [c.kind === 'message' ? 'Sujet' : 'Demande', topic],
      ['Nom', c.fullName],
      ['E-mail', c.email],
      ['Téléphone', c.phone],
      [isReply ? 'Réponse' : 'Message', content],
      ['Langue du site', c.locale],
    ];
    const link = this.backofficeLink(c);
    await this.mailer.send({
      to,
      subject: `${title} — ${c.fullName}`,
      html: layout(
        title,
        rows(entries) +
          paragraph(
            'Répondez à cet e-mail pour écrire directement à la personne, ou depuis le back office.',
          ) +
          (link ? button('Ouvrir dans le back office', link) : ''),
      ),
      text: textRows(entries),
      replyTo: c.email,
    });
  }

  /** Accusé de réception d'un message « Écrivez-nous ». */
  async acknowledge(c: MailedConversation) {
    const locale = resolveLocale(c.locale);
    const t = TEXTS[locale];
    const { replyTo } = await this.notifications.settings();
    await this.mailer.send({
      to: c.email,
      replyTo,
      subject: t.ackSubject,
      html: layout(
        t.ackTitle,
        paragraph(t.ack(c.fullName)) +
          (c.original ? quote(t.yourMessage, c.original) : ''),
      ),
      text: t.ack(c.fullName),
    });
  }

  /** Réponse de l'équipe, avec le lien pour répondre en ligne. */
  async sendTeamReply(c: MailedConversation, content: string, token: string) {
    const locale = resolveLocale(c.locale);
    const t = TEXTS[locale];
    const url = this.conversationUrl(token, c.locale);
    const { replyTo } = await this.notifications.settings();
    const topic = t.topicWord(c.kind);
    await this.mailer.send({
      to: c.email,
      replyTo,
      subject: t.replySubject(topic),
      html: layout(
        t.replyTitle,
        paragraph(t.hello(c.fullName)) +
          paragraph(content) +
          (c.original ? quote(t.yourMessage, c.original) : '') +
          button(t.replyButton, url) +
          `<p style="margin:16px 0 0;color:#6b7280;font-size:13px">${escapeHtml(t.replyHelp)}</p>`,
      ),
      text: [
        t.hello(c.fullName),
        content,
        `${t.replyButton} : ${url}`,
        t.replyHelp,
      ].join('\n\n'),
    });
  }
}
