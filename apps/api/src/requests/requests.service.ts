import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { AuditService } from '../audit/audit.service.js';
import { isBot } from '../common/anti-spam/honeypot.js';
import type { AdminContext } from '../common/collection/admin-context.js';
import { Prisma } from '../generated/prisma/client.js';
import { AppointmentStatus, RequestType } from '../generated/prisma/enums.js';
import { MediaService } from '../media/media.service.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { RequestsQueryDto } from './dto/admin-request.dto.js';
import { ANSWERS_DTOS } from './dto/answers.dto.js';
import type { SubmitRequestDto } from './dto/submit-request.dto.js';
import { requestReference } from './reference.js';

/** Une démo se réserve au moins 2 heures à l'avance, au plus 60 jours. */
export const BOOKING_MIN_NOTICE_MS = 2 * 60 * 60 * 1000;
export const BOOKING_MAX_DAYS = 60;

/** Types dont le message est obligatoire (il décrit le besoin). */
const MESSAGE_REQUIRED: RequestType[] = [
  RequestType.QUOTE,
  RequestType.PARTNERSHIP,
  RequestType.SUPPORT,
];

const NOTIFY_INCLUDE = {
  service: { select: { title: true } },
  product: { select: { name: true } },
  jobOffer: { select: { title: true } },
  appointment: { include: { slot: true } },
} as const;

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

/** Référence courte donnée à l'internaute (voir reference.ts). */
const reference = requestReference;

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly media: MediaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /** Demande envoyée depuis le site. */
  async submit(dto: SubmitRequestDto, cv: Express.Multer.File | undefined) {
    // Champ piège rempli : un robot. Il croit avoir réussi, rien n'est gardé.
    if (isBot(dto)) {
      return {
        reference: reference(randomUUID()),
        status: 'received' as const,
      };
    }

    const answers = await this.checkAnswers(dto);
    this.checkRules(dto, cv, answers);
    await this.checkReferences(dto);

    const attachment = cv ? await this.media.savePrivatePdf(cv) : null;

    let id: string;
    try {
      id = await this.prisma.$transaction(async (tx) => {
        if (dto.slotId) await this.assertSlotBookable(tx, dto.slotId);
        const request = await tx.request.create({
          data: {
            type: dto.type,
            fullName: dto.fullName.trim(),
            companyName: dto.companyName?.trim() || null,
            channel: dto.channel,
            email: dto.email?.trim().toLowerCase() || null,
            phone: dto.phone || null,
            message: dto.message?.trim() || null,
            locale: dto.locale ?? 'fr',
            answers: answers as Prisma.InputJsonObject,
            serviceId: dto.serviceId,
            productId: dto.productId,
            jobOfferId: dto.jobOfferId,
            attachmentId: attachment?.id,
            appointment: dto.slotId
              ? { create: { slotId: dto.slotId } }
              : undefined,
          },
        });
        return request.id;
      });
    } catch (error) {
      if (attachment) {
        await this.prisma.media.delete({ where: { id: attachment.id } });
        await rm(this.media.privatePath(attachment.fileName), { force: true });
      }
      if (isUniqueViolation(error)) {
        throw new ConflictException(
          'Ce créneau vient d’être réservé par quelqu’un d’autre. Choisissez-en un autre.',
        );
      }
      throw error;
    }

    const saved = await this.prisma.request.findUniqueOrThrow({
      where: { id },
      include: NOTIFY_INCLUDE,
    });
    // E-mails envoyés en arrière-plan : la réponse n'attend pas le serveur SMTP.
    void this.notifications.notifyNewRequest(saved);

    return {
      reference: reference(saved.id),
      status: 'received' as const,
      appointment: saved.appointment
        ? { startsAt: saved.appointment.slot.startsAt }
        : null,
    };
  }

  /** Questions guidées : vérifiées selon le type de demande. */
  private async checkAnswers(dto: SubmitRequestDto) {
    const answers = plainToInstance(ANSWERS_DTOS[dto.type], dto.answers ?? {});
    const errors = await validate(answers, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      throw new BadRequestException(
        errors.flatMap((e) =>
          Object.values(e.constraints ?? {}).map(
            (m) => `answers.${e.property} : ${m}`,
          ),
        ),
      );
    }
    return JSON.parse(JSON.stringify(answers)) as Record<
      string,
      string | undefined
    >;
  }

  private checkRules(
    dto: SubmitRequestDto,
    cv: Express.Multer.File | undefined,
    answers: Record<string, string | undefined>,
  ) {
    const problems: string[] = [];
    if (MESSAGE_REQUIRED.includes(dto.type) && !dto.message?.trim()) {
      problems.push('message : décrivez votre besoin.');
    }
    if (dto.type === RequestType.SUPPORT && !dto.productId) {
      problems.push('productId : précisez l’application concernée.');
    }
    if (dto.slotId && dto.type !== RequestType.DEMO) {
      problems.push('slotId : un créneau ne se réserve que pour une démo.');
    }
    if (dto.jobOfferId && dto.type !== RequestType.APPLICATION) {
      problems.push('jobOfferId : réservé aux candidatures.');
    }
    if (cv && dto.type !== RequestType.APPLICATION) {
      problems.push('cv : un fichier ne se joint qu’à une candidature.');
    }
    if (
      dto.type === RequestType.APPLICATION &&
      !cv &&
      !answers.linkedinUrl &&
      !answers.portfolioUrl
    ) {
      problems.push(
        'cv : joignez un CV en PDF ou un lien LinkedIn / portfolio.',
      );
    }
    if (problems.length > 0) throw new BadRequestException(problems);
  }

  /** Le service, l'application ou l'offre choisis doivent être publiés. */
  private async checkReferences(dto: SubmitRequestDto) {
    const [service, product, jobOffer] = await Promise.all([
      dto.serviceId &&
        this.prisma.service.findFirst({
          where: { id: dto.serviceId, isVisible: true },
        }),
      dto.productId &&
        this.prisma.product.findFirst({
          where: { id: dto.productId, isVisible: true },
        }),
      dto.jobOfferId &&
        this.prisma.jobOffer.findFirst({
          where: { id: dto.jobOfferId, isOpen: true },
        }),
    ]);
    const problems = [
      dto.serviceId && !service && 'serviceId : service introuvable.',
      dto.productId && !product && 'productId : application introuvable.',
      dto.jobOfferId &&
        !jobOffer &&
        'jobOfferId : offre introuvable ou fermée.',
    ].filter(Boolean) as string[];
    if (problems.length > 0) throw new BadRequestException(problems);
  }

  private async assertSlotBookable(
    tx: Prisma.TransactionClient,
    slotId: string,
  ) {
    const slot = await tx.demoSlot.findUnique({
      where: { id: slotId },
      include: { appointment: true },
    });
    const now = Date.now();
    if (!slot) throw new BadRequestException('Créneau introuvable.');
    if (
      slot.startsAt.getTime() < now + BOOKING_MIN_NOTICE_MS ||
      slot.startsAt.getTime() > now + BOOKING_MAX_DAYS * 86_400_000
    ) {
      throw new BadRequestException('Ce créneau n’est plus réservable.');
    }
    if (slot.appointment) {
      throw new ConflictException(
        'Ce créneau vient d’être réservé par quelqu’un d’autre. Choisissez-en un autre.',
      );
    }
  }

  // ─────────────────────────── Back office ───────────────────────────

  async list(query: RequestsQueryDto) {
    const q = query.q?.trim();
    const byReference = q ? await this.idsWithReference(q) : [];
    const where: Prisma.RequestWhereInput = {
      status: query.status,
      type: query.type,
      OR: q
        ? [
            ...(['fullName', 'companyName', 'email', 'phone'] as const).map(
              (field) => ({
                [field]: { contains: q, mode: 'insensitive' as const },
              }),
            ),
            ...(byReference.length > 0 ? [{ id: { in: byReference } }] : []),
          ]
        : undefined,
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.request.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: (query.page - 1) * query.limit,
        omit: { replyTokenHash: true },
        include: {
          service: { select: { id: true, title: true } },
          product: { select: { id: true, name: true } },
          appointment: { include: { slot: true } },
          _count: { select: { notes: true } },
        },
      }),
      this.prisma.request.count({ where }),
    ]);
    return {
      items: items.map((item) => ({ ...item, reference: reference(item.id) })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  /** Demandes dont la référence (fin de l'identifiant) est celle cherchée. */
  private async idsWithReference(q: string): Promise<string[]> {
    if (!/^[0-9a-f]{8}$/i.test(q)) return [];
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM requests WHERE id::text LIKE ${`%${q.toLowerCase()}`}`;
    return rows.map((row) => row.id);
  }

  async detail(id: string) {
    const request = await this.prisma.request.findUnique({
      where: { id },
      omit: { replyTokenHash: true },
      include: {
        replies: {
          orderBy: { createdAt: 'asc' },
          include: { admin: { select: { email: true } } },
        },
        service: { select: { id: true, title: true } },
        product: { select: { id: true, name: true } },
        jobOffer: { select: { id: true, title: true } },
        appointment: { include: { slot: true } },
        attachment: {
          select: { id: true, originalName: true, sizeBytes: true },
        },
        notes: {
          orderBy: { createdAt: 'asc' },
          include: { admin: { select: { email: true } } },
        },
      },
    });
    if (!request) throw new NotFoundException('Demande introuvable.');
    // Ouvrir la demande vaut lecture de la réponse de l'internaute.
    if (request.unreadReply) {
      await this.prisma.request.update({
        where: { id },
        data: { unreadReply: false },
      });
    }
    return {
      ...request,
      reference: reference(request.id),
      // Liens prêts à l'emploi pour répondre par le canal choisi.
      contact: {
        whatsapp: request.phone
          ? `https://wa.me/${request.phone.replace(/\D/g, '')}`
          : null,
        email: request.email ? `mailto:${request.email}` : null,
      },
    };
  }

  async updateStatus(
    id: string,
    status: Prisma.RequestUpdateInput['status'],
    ctx: AdminContext,
  ) {
    const request = await this.prisma.request.update({
      where: { id },
      data: { status },
      omit: { replyTokenHash: true },
    });
    await this.audit.log({
      action: 'request.status',
      entity: 'request',
      entityId: id,
      details: { status: request.status },
      ...ctx,
    });
    return request;
  }

  async addNote(requestId: string, content: string, ctx: AdminContext) {
    const note = await this.prisma.requestNote.create({
      data: { requestId, content: content.trim(), adminId: ctx.adminId },
      include: { admin: { select: { email: true } } },
    });
    await this.audit.log({
      action: 'request.note.create',
      entity: 'request',
      entityId: requestId,
      ...ctx,
    });
    return note;
  }

  async deleteNote(requestId: string, noteId: string, ctx: AdminContext) {
    const { count } = await this.prisma.requestNote.deleteMany({
      where: { id: noteId, requestId },
    });
    if (count === 0) throw new NotFoundException('Note introuvable.');
    await this.audit.log({
      action: 'request.note.delete',
      entity: 'request',
      entityId: requestId,
      ...ctx,
    });
  }

  /** Démo faite, ou annulée : dans ce cas le créneau redevient libre. */
  async updateAppointment(
    requestId: string,
    status: AppointmentStatus,
    ctx: AdminContext,
  ) {
    const appointment = await this.prisma.appointment.findUnique({
      where: { requestId },
    });
    if (!appointment)
      throw new NotFoundException('Aucune démo réservée pour cette demande.');
    if (status === AppointmentStatus.CANCELLED) {
      await this.prisma.appointment.delete({ where: { id: appointment.id } });
    } else {
      await this.prisma.appointment.update({
        where: { id: appointment.id },
        data: { status },
      });
    }
    await this.audit.log({
      action: `appointment.${status.toLowerCase()}`,
      entity: 'request',
      entityId: requestId,
      ...ctx,
    });
  }

  /** Fichier du CV, pour le téléchargement depuis le back office. */
  async attachment(requestId: string, ctx: AdminContext) {
    const request = await this.prisma.request.findUnique({
      where: { id: requestId },
      include: { attachment: true },
    });
    if (!request?.attachment)
      throw new NotFoundException('Aucun fichier joint.');
    await this.audit.log({
      action: 'request.attachment.download',
      entity: 'request',
      entityId: requestId,
      ...ctx,
    });
    return {
      path: this.media.privatePath(request.attachment.fileName),
      name: request.attachment.originalName,
    };
  }
}
