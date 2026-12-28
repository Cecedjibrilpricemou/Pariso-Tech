import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { AuditService } from '../audit/audit.service.js';
import { isBot } from '../common/anti-spam/honeypot.js';
import type { AdminContext } from '../common/collection/admin-context.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MessageStatus } from '../generated/prisma/enums.js';
import { ConversationMailsService } from '../notifications/conversation-mails.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { MessagesQueryDto, SubmitMessageDto } from './messages.dto.js';

/** Un accusé de réception au plus par heure et par adresse. */
const ACK_INTERVAL_MS = 60 * 60 * 1000;

/** Messages « Écrivez-nous » : dépôt depuis l'accueil, boîte du back office. */
@Injectable()
export class MessagesService {
  private readonly logger = new Logger(MessagesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly mails: ConversationMailsService,
    private readonly audit: AuditService,
  ) {}

  async submit(dto: SubmitMessageDto) {
    // Champ piège rempli : un robot. Il croit avoir réussi, rien n'est gardé.
    if (isBot(dto)) return { status: 'received' as const };
    const message = await this.prisma.contactMessage.create({
      data: {
        fullName: dto.fullName.trim(),
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone || null,
        subject: dto.subject,
        message: dto.message.trim(),
        locale: dto.locale ?? 'fr',
      },
    });
    // E-mails en arrière-plan : la réponse n'attend pas le serveur SMTP.
    void this.notify(message);
    return { status: 'received' as const };
  }

  private async notify(message: Prisma.ContactMessageGetPayload<object>) {
    const conversation = {
      kind: 'message' as const,
      id: message.id,
      fullName: message.fullName,
      email: message.email,
      phone: message.phone,
      topic: message.subject,
      locale: message.locale,
      original: message.message,
    };
    const recentAck = await this.prisma.contactMessage.findFirst({
      where: {
        email: message.email,
        id: { not: message.id },
        acknowledgedAt: { gt: new Date(Date.now() - ACK_INTERVAL_MS) },
      },
    });
    const tasks: Promise<unknown>[] = [
      this.mails.alertTeam(conversation, message.message, false),
    ];
    if (!recentAck) {
      tasks.push(
        this.mails.acknowledge(conversation).then(() =>
          this.prisma.contactMessage.update({
            where: { id: message.id },
            data: { acknowledgedAt: new Date() },
          }),
        ),
      );
    }
    for (const result of await Promise.allSettled(tasks)) {
      if (result.status === 'rejected') {
        this.logger.error(
          `E-mail du message ${message.id} non envoyé : ${(result.reason as Error).message}`,
        );
      }
    }
  }

  // ─────────────────────────── Back office ───────────────────────────

  async list(query: MessagesQueryDto) {
    const q = query.q?.trim();
    const where: Prisma.ContactMessageWhereInput = {
      status: query.status ?? { not: MessageStatus.ARCHIVED },
      OR: q
        ? (['fullName', 'email', 'phone', 'message'] as const).map((field) => ({
            [field]: { contains: q, mode: 'insensitive' as const },
          }))
        : undefined,
    };
    const [items, total, unread] = await this.prisma.$transaction([
      this.prisma.contactMessage.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: (query.page - 1) * query.limit,
        omit: { replyTokenHash: true },
        include: { _count: { select: { replies: true } } },
      }),
      this.prisma.contactMessage.count({ where }),
      this.prisma.contactMessage.count({
        where: { status: MessageStatus.NEW },
      }),
    ]);
    return { items, total, unread, page: query.page, limit: query.limit };
  }

  /** Nombre de messages à lire (compteur du menu). */
  async unread() {
    return {
      count: await this.prisma.contactMessage.count({
        where: { status: MessageStatus.NEW },
      }),
    };
  }

  /** Ouvrir un message nouveau le marque comme lu. */
  async detail(id: string) {
    const message = await this.prisma.contactMessage.findUnique({
      where: { id },
      omit: { replyTokenHash: true },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { admin: { select: { email: true } } },
        },
      },
    });
    if (!message) throw new NotFoundException('Message introuvable.');
    if (message.status === MessageStatus.NEW) {
      await this.prisma.contactMessage.update({
        where: { id },
        data: { status: MessageStatus.READ },
      });
      message.status = MessageStatus.READ;
    }
    return message;
  }

  async updateStatus(id: string, status: MessageStatus, ctx: AdminContext) {
    const message = await this.prisma.contactMessage
      .update({
        where: { id },
        data: { status },
        omit: { replyTokenHash: true },
      })
      .catch(() => {
        throw new NotFoundException('Message introuvable.');
      });
    await this.audit.log({
      action: 'message.status',
      entity: 'message',
      entityId: id,
      details: { status },
      ...ctx,
    });
    return message;
  }

  /** Suppression définitive (propriétaire seulement) : message et réponses. */
  async remove(id: string, ctx: AdminContext) {
    const { count } = await this.prisma.contactMessage.deleteMany({
      where: { id },
    });
    if (count === 0) throw new NotFoundException('Message introuvable.');
    await this.audit.log({
      action: 'message.delete',
      entity: 'message',
      entityId: id,
      ...ctx,
    });
  }
}
