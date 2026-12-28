import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import type { AdminContext } from '../common/collection/admin-context.js';
import {
  MessageStatus,
  ReplyAuthor,
  RequestStatus,
} from '../generated/prisma/enums.js';
import {
  ConversationMailsService,
  type MailedConversation,
} from '../notifications/conversation-mails.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

/** Durée de validité du lien de réponse envoyé à l'internaute. */
export const REPLY_LINK_DAYS = 30;

export type ConversationKind = 'message' | 'request';

/** Jeton du lien : 32 octets aléatoires en base64url (43 caractères). */
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const REPLIES = {
  orderBy: { createdAt: 'asc' },
  include: { admin: { select: { email: true } } },
} as const;

type Conversation = {
  kind: ConversationKind;
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  topic: string;
  locale: string;
  original: string | null;
  createdAt: Date;
  expiresAt: Date | null;
  replies: { author: ReplyAuthor; content: string; createdAt: Date }[];
};

/**
 * Conversations par e-mail, communes aux messages « Écrivez-nous » et aux demandes :
 * réponse de l'équipe (e-mail + lien de 30 jours) et réponse de l'internaute depuis ce lien.
 * Seule l'empreinte du jeton est gardée ; chaque réponse de l'équipe remplace le lien.
 */
@Injectable()
export class ConversationsService {
  private readonly logger = new Logger(ConversationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mails: ConversationMailsService,
    private readonly audit: AuditService,
  ) {}

  private async load(kind: ConversationKind, where: object) {
    if (kind === 'message') {
      const m = await this.prisma.contactMessage.findFirst({
        where,
        include: { replies: REPLIES },
      });
      return m && toConversation('message', m, m.subject, m.message);
    }
    const r = await this.prisma.request.findFirst({
      where,
      include: { replies: REPLIES },
    });
    return r && toConversation('request', r, r.type, r.message);
  }

  /** Conversation d'un lien encore valable, sinon null. */
  private async byToken(token: string) {
    if (!TOKEN_PATTERN.test(token)) return null;
    const where = {
      replyTokenHash: hashToken(token),
      replyTokenExpiresAt: { gt: new Date() },
    };
    return (
      (await this.load('message', where)) ?? (await this.load('request', where))
    );
  }

  private async byTokenOrFail(token: string) {
    const conversation = await this.byToken(token);
    if (!conversation) {
      throw new NotFoundException(
        'Ce lien n’est plus valable. Écrivez-nous depuis le site.',
      );
    }
    return conversation;
  }

  /** Page publique : l'échange, sans aucune information sur l'équipe. */
  async publicView(token: string) {
    const c = await this.byTokenOrFail(token);
    return {
      kind: c.kind,
      topic: c.topic,
      fullName: c.fullName,
      locale: c.locale,
      createdAt: c.createdAt,
      expiresAt: c.expiresAt,
      original: c.original,
      replies: c.replies.map((r) => ({
        author: r.author,
        content: r.content,
        createdAt: r.createdAt,
      })),
    };
  }

  /** L'internaute répond depuis son lien : la conversation repasse « à lire ». */
  async visitorReply(token: string, content: string) {
    const c = await this.byTokenOrFail(token);
    const text = content.trim();
    await this.prisma.$transaction(async (tx) => {
      if (c.kind === 'message') {
        await tx.reply.create({
          data: { messageId: c.id, author: ReplyAuthor.VISITOR, content: text },
        });
        await tx.contactMessage.update({
          where: { id: c.id },
          data: { status: MessageStatus.NEW },
        });
      } else {
        await tx.reply.create({
          data: { requestId: c.id, author: ReplyAuthor.VISITOR, content: text },
        });
        await tx.request.update({
          where: { id: c.id },
          data: { unreadReply: true },
        });
      }
    });
    if (c.email) {
      void this.mails
        .alertTeam(mailed(c), text, true)
        .catch((error: Error) =>
          this.logger.error(`Alerte de réponse non envoyée : ${error.message}`),
        );
    }
    return { status: 'received' as const };
  }

  /** Réponse de l'équipe : envoyée par e-mail avec un nouveau lien, puis enregistrée. */
  async teamReply(
    kind: ConversationKind,
    id: string,
    content: string,
    ctx: AdminContext,
  ) {
    const c = await this.load(kind, { id });
    if (!c) {
      throw new NotFoundException(
        kind === 'message' ? 'Message introuvable.' : 'Demande introuvable.',
      );
    }
    if (!c.email) {
      throw new BadRequestException(
        'Cette demande n’a pas d’adresse e-mail : répondez par WhatsApp ou par téléphone.',
      );
    }
    const text = content.trim();
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + REPLY_LINK_DAYS * 86_400_000);

    // L'e-mail part d'abord : une réponse enregistrée doit être une réponse reçue.
    try {
      await this.mails.sendTeamReply(mailed(c), text, token);
    } catch (error) {
      this.logger.error(`Réponse non envoyée : ${(error as Error).message}`);
      throw new ServiceUnavailableException(
        'L’e-mail n’a pas pu partir. Réessayez dans un instant.',
      );
    }

    const link = {
      replyTokenHash: hashToken(token),
      replyTokenExpiresAt: expiresAt,
    };
    const reply = await this.prisma.$transaction(async (tx) => {
      if (kind === 'message') {
        await tx.contactMessage.update({
          where: { id },
          data: { ...link, status: MessageStatus.ANSWERED },
        });
      } else {
        const request = await tx.request.findUniqueOrThrow({ where: { id } });
        await tx.request.update({
          where: { id },
          data: {
            ...link,
            unreadReply: false,
            // Une demande nouvelle passe « en cours » ; les autres gardent leur étape.
            status:
              request.status === RequestStatus.NEW
                ? RequestStatus.IN_PROGRESS
                : undefined,
          },
        });
      }
      return tx.reply.create({
        data: {
          [kind === 'message' ? 'messageId' : 'requestId']: id,
          author: ReplyAuthor.TEAM,
          adminId: ctx.adminId,
          content: text,
        },
        include: { admin: { select: { email: true } } },
      });
    });

    await this.audit.log({
      action: `${kind}.reply`,
      entity: kind,
      entityId: id,
      ...ctx,
    });
    return reply;
  }
}

function toConversation(
  kind: ConversationKind,
  row: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    locale: string;
    createdAt: Date;
    replyTokenExpiresAt: Date | null;
    replies: Conversation['replies'];
  },
  topic: string,
  original: string | null,
): Conversation {
  return {
    kind,
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    phone: row.phone,
    topic,
    locale: row.locale,
    original,
    createdAt: row.createdAt,
    expiresAt: row.replyTokenExpiresAt,
    replies: row.replies,
  };
}

const mailed = (c: Conversation): MailedConversation => ({
  kind: c.kind,
  id: c.id,
  fullName: c.fullName,
  email: c.email!,
  phone: c.phone,
  topic: c.topic,
  locale: c.locale,
  original: c.original,
});
