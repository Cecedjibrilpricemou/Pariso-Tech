import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiCreatedResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service.js';
import { AntiSpam } from '../common/anti-spam/anti-spam.guard.js';
import { isBot } from '../common/anti-spam/honeypot.js';
import {
  type AdminContext,
  adminContext,
} from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { ReviewStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ModerateReviewDto,
  ReviewsQueryDto,
  SubmitReviewDto,
} from './review.dto.js';
import { RequirePermission } from '../auth/permissions.js';

/** Avis des internautes : déposés en attente, publiés après validation. */
@Injectable()
export class ReviewsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async submit(dto: SubmitReviewDto) {
    if (isBot(dto)) return; // champ piège rempli : ignoré sans le dire
    await this.prisma.review.create({
      data: {
        authorName: dto.authorName.trim(),
        rating: dto.rating,
        comment: dto.comment.trim(),
        locale: dto.locale ?? 'fr',
      },
    });
  }

  async list(query: ReviewsQueryDto) {
    const where = query.status ? { status: query.status } : {};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: query.limit,
        skip: (query.page - 1) * query.limit,
      }),
      this.prisma.review.count({ where }),
    ]);
    return { items, total, page: query.page, limit: query.limit };
  }

  async moderate(id: string, status: ReviewStatus, ctx: AdminContext) {
    const review = await this.prisma.review.update({
      where: { id },
      data: {
        status,
        moderatedAt: status === ReviewStatus.PENDING ? null : new Date(),
      },
    });
    await this.audit.log({
      action: `review.${status.toLowerCase()}`,
      entity: 'review',
      entityId: id,
      ...ctx,
    });
    return review;
  }

  async remove(id: string, ctx: AdminContext) {
    await this.prisma.review.delete({ where: { id } });
    await this.audit.log({
      action: 'review.delete',
      entity: 'review',
      entityId: id,
      ...ctx,
    });
  }
}

@ApiTags('Avis (site public)')
@Controller('public/reviews')
export class PublicReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** Dépose un avis, publié seulement après validation. 3 avis par heure et par IP. */
  @Public()
  @AntiSpam()
  @Throttle({ default: { limit: 3, ttl: 3_600_000 } })
  @Post()
  @ApiCreatedResponse({ description: 'Avis reçu, en attente de validation.' })
  async submit(@Body() dto: SubmitReviewDto) {
    await this.reviews.submit(dto);
    return { status: 'pending' };
  }
}

@ApiTags('Avis (modération)')
@RequirePermission('reviews')
@Controller('admin/reviews')
export class AdminReviewsController {
  constructor(private readonly reviews: ReviewsService) {}

  /** Avis, filtrables par statut (PENDING pour ceux à valider). */
  @Get()
  list(@Query() query: ReviewsQueryDto) {
    return this.reviews.list(query);
  }

  @Patch(':id')
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ModerateReviewDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.reviews.moderate(id, dto.status, adminContext(admin, req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.reviews.remove(id, adminContext(admin, req));
  }
}

@Module({
  controllers: [PublicReviewsController, AdminReviewsController],
  providers: [ReviewsService],
})
export class ReviewsModule {}
