import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsIn,
  IsInt,
  IsOptional,
  Matches,
  Max,
  Min,
} from 'class-validator';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service.js';
import {
  type AdminContext,
  adminContext,
} from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  BOOKING_MAX_DAYS,
  BOOKING_MIN_NOTICE_MS,
} from '../requests/requests.service.js';
import { RequirePermission } from '../auth/permissions.js';

const MINUTE = 60_000;
const DAY = 86_400_000;

export class CreateSlotDto {
  /** Début, en UTC (heure de Conakry). @example 2027-01-15T09:00:00Z */
  @Type(() => Date)
  @IsDate()
  startsAt: Date;

  @IsIn([15, 30, 45, 60, 90])
  durationMinutes: number;
}

export class CreateSlotsForDayDto {
  /** @example 2027-01-15 */
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date : format AAAA-MM-JJ.' })
  date: string;

  /** Heure du premier créneau. @example 09:00 */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'from : format HH:MM.' })
  from: string;

  /** Heure de fin du dernier créneau. @example 12:00 */
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: 'to : format HH:MM.' })
  to: string;

  @IsIn([15, 30, 45, 60, 90])
  durationMinutes: number;
}

export class SlotsQueryDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  /** Nombre de jours affichés à partir de « from » (30 par défaut). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(180)
  days = 30;
}

/**
 * Créneaux de démo, en UTC (l'heure de Conakry est UTC+0).
 * Un créneau réservé ne peut pas être supprimé : annulez d'abord la démo.
 */
@Injectable()
export class DemoSlotsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Créneaux libres proposés sur le site. */
  available() {
    const now = Date.now();
    return this.prisma.demoSlot.findMany({
      where: {
        appointment: null,
        startsAt: {
          gte: new Date(now + BOOKING_MIN_NOTICE_MS),
          lte: new Date(now + BOOKING_MAX_DAYS * DAY),
        },
      },
      orderBy: { startsAt: 'asc' },
      take: 300,
      select: { id: true, startsAt: true, endsAt: true },
    });
  }

  list(query: SlotsQueryDto) {
    const from = query.from ?? new Date(new Date().setUTCHours(0, 0, 0, 0));
    return this.prisma.demoSlot.findMany({
      where: {
        startsAt: {
          gte: from,
          lt: new Date(from.getTime() + query.days * DAY),
        },
      },
      orderBy: { startsAt: 'asc' },
      include: {
        appointment: {
          select: {
            status: true,
            reminderSentAt: true,
            request: {
              select: { id: true, fullName: true, companyName: true },
            },
          },
        },
      },
    });
  }

  async create(dto: CreateSlotDto, ctx: AdminContext) {
    if (dto.startsAt.getTime() < Date.now())
      throw new BadRequestException('Ce créneau est déjà passé.');
    const slot = await this.prisma.demoSlot.create({
      data: {
        startsAt: dto.startsAt,
        endsAt: new Date(dto.startsAt.getTime() + dto.durationMinutes * MINUTE),
      },
    });
    await this.audit.log({
      action: 'demo_slot.create',
      entity: 'demo_slot',
      entityId: slot.id,
      ...ctx,
    });
    return slot;
  }

  /** Découpe une plage horaire en créneaux. Ceux qui existent déjà sont ignorés. */
  async createForDay(dto: CreateSlotsForDayDto, ctx: AdminContext) {
    const start = new Date(`${dto.date}T${dto.from}:00Z`);
    const end = new Date(`${dto.date}T${dto.to}:00Z`);
    if (Number.isNaN(start.getTime()) || end <= start) {
      throw new BadRequestException('Plage horaire invalide.');
    }
    const step = dto.durationMinutes * MINUTE;
    const now = Date.now();
    const data: { startsAt: Date; endsAt: Date }[] = [];
    for (let t = start.getTime(); t + step <= end.getTime(); t += step) {
      if (t > now)
        data.push({ startsAt: new Date(t), endsAt: new Date(t + step) });
    }
    if (data.length === 0)
      throw new BadRequestException('Aucun créneau à venir dans cette plage.');
    const { count } = await this.prisma.demoSlot.createMany({
      data,
      skipDuplicates: true,
    });
    await this.audit.log({
      action: 'demo_slot.create_many',
      entity: 'demo_slot',
      details: { date: dto.date, count },
      ...ctx,
    });
    return { created: count, skipped: data.length - count };
  }

  async remove(id: string, ctx: AdminContext) {
    const slot = await this.prisma.demoSlot.findUnique({
      where: { id },
      include: { appointment: true },
    });
    if (!slot) throw new NotFoundException('Créneau introuvable.');
    if (slot.appointment) {
      throw new ConflictException(
        'Ce créneau est réservé : annulez d’abord la démo.',
      );
    }
    await this.prisma.demoSlot.delete({ where: { id } });
    await this.audit.log({
      action: 'demo_slot.delete',
      entity: 'demo_slot',
      entityId: id,
      ...ctx,
    });
  }
}

@ApiTags('Créneaux de démo (site public)')
@Public()
@Controller('public/demo-slots')
export class PublicDemoSlotsController {
  constructor(private readonly slots: DemoSlotsService) {}

  /** Créneaux libres, de 2 heures à 60 jours à l'avance. */
  @Get()
  @Header('Cache-Control', 'no-store')
  available() {
    return this.slots.available();
  }
}

@ApiTags('Créneaux de démo (back office)')
@RequirePermission('slots')
@Controller('admin/demo-slots')
export class AdminDemoSlotsController {
  constructor(private readonly slots: DemoSlotsService) {}

  @Get()
  list(@Query() query: SlotsQueryDto) {
    return this.slots.list(query);
  }

  @Post()
  create(
    @Body() dto: CreateSlotDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.slots.create(dto, adminContext(admin, req));
  }

  /** Plusieurs créneaux d'un coup : une journée, de « from » à « to ». */
  @Post('day')
  createForDay(
    @Body() dto: CreateSlotsForDayDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.slots.createForDay(dto, adminContext(admin, req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.slots.remove(id, adminContext(admin, req));
  }
}

@Module({
  controllers: [PublicDemoSlotsController, AdminDemoSlotsController],
  providers: [DemoSlotsService],
})
export class AppointmentsModule {}
