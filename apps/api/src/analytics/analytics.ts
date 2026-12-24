import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Module,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import type { Request } from 'express';
import { RequirePermission } from '../auth/permissions.js';
import { Public } from '../common/decorators/public.decorator.js';
import { LOCALES, type Locale, localize } from '../common/i18n/localize.js';
import { RequestStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY = 86_400_000;

/** Robots d'indexation et outils : leurs visites ne sont pas comptées. */
const BOT_USER_AGENT =
  /bot|crawl|spider|slurp|preview|lighthouse|headless|curl|wget|python|monitor/i;

export class PageViewDto {
  /** Chemin de la page, sans paramètres. @example /applications/afrika-school */
  @IsString()
  @MaxLength(200)
  @Matches(/^\/[\w\-./~%]*$/, { message: 'path : chemin de page invalide.' })
  path: string;

  @IsIn(LOCALES)
  locale: Locale;
}

export class SummaryQueryDto {
  /** Période en jours, jusqu'à aujourd'hui (30 par défaut). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(365)
  days = 30;
}

const utcDay = (date: Date) => date.toISOString().slice(0, 10);

/** Nettoie le chemin : « /actualites/ » et « /actualites » comptent ensemble. */
export const normalizePath = (path: string) =>
  path.length > 1 ? path.replace(/\/+$/, '') || '/' : path;

/**
 * Statistiques sans données personnelles : un compteur par page, langue et
 * jour. Ni adresse IP, ni cookie, ni identifiant de visiteur.
 */
@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordPageView(dto: PageViewDto, userAgent: string | undefined) {
    if (!userAgent || BOT_USER_AGENT.test(userAgent)) return;
    const day = utcDay(new Date());
    // Incrément atomique : deux visites simultanées comptent bien pour deux.
    await this.prisma.$executeRaw`
      INSERT INTO "page_views" ("day", "path", "locale", "views")
      VALUES (${day}::date, ${normalizePath(dto.path)}, ${dto.locale}, 1)
      ON CONFLICT ("day", "path", "locale") DO UPDATE SET "views" = "page_views"."views" + 1`;
  }

  /** Données du tableau de bord : visites, demandes par service, taux de réussite. */
  async summary(days: number) {
    const today = new Date(`${utcDay(new Date())}T00:00:00Z`);
    const from = new Date(today.getTime() - (days - 1) * DAY);
    // Période précédente, de même durée, juste avant : pour l'évolution.
    const previousFrom = new Date(from.getTime() - days * DAY);
    const requestsWhere = { createdAt: { gte: from } };

    const [
      viewsByDay,
      topPages,
      byType,
      byStatus,
      byService,
      previousViews,
      previousRequests,
    ] = await Promise.all([
      this.prisma.pageView.groupBy({
        by: ['day'],
        where: { day: { gte: from } },
        _sum: { views: true },
      }),
      this.prisma.pageView.groupBy({
        by: ['path'],
        where: { day: { gte: from } },
        _sum: { views: true },
        orderBy: { _sum: { views: 'desc' } },
        take: 10,
      }),
      this.prisma.request.groupBy({
        by: ['type'],
        where: requestsWhere,
        _count: true,
      }),
      this.prisma.request.groupBy({
        by: ['status'],
        where: requestsWhere,
        _count: true,
      }),
      this.prisma.request.groupBy({
        by: ['serviceId'],
        where: requestsWhere,
        _count: true,
      }),
      this.prisma.pageView.aggregate({
        where: { day: { gte: previousFrom, lt: from } },
        _sum: { views: true },
      }),
      this.prisma.request.count({
        where: { createdAt: { gte: previousFrom, lt: from } },
      }),
    ]);

    const services = await this.prisma.service.findMany({
      where: {
        id: {
          in: byService
            .map((s) => s.serviceId)
            .filter((id): id is string => id !== null),
        },
      },
      select: { id: true, title: true },
    });

    // Une valeur par jour, même sans visite, pour un graphique continu.
    const perDay = new Map(
      viewsByDay.map((v) => [utcDay(v.day), v._sum.views ?? 0]),
    );
    const visitsByDay = Array.from({ length: days }, (_, i) => {
      const day = utcDay(new Date(from.getTime() + i * DAY));
      return { day, views: perDay.get(day) ?? 0 };
    });
    const totalVisits = visitsByDay.reduce((sum, d) => sum + d.views, 0);

    const statusCount = (status: RequestStatus) =>
      byStatus.find((s) => s.status === status)?._count ?? 0;
    const totalRequests = byStatus.reduce((sum, s) => sum + s._count, 0);
    const won = statusCount(RequestStatus.WON);
    const lost = statusCount(RequestStatus.LOST);
    const ratio = (part: number, whole: number) =>
      whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;

    return {
      period: { from: utcDay(from), to: utcDay(today), days },
      /** Mêmes compteurs sur la période précédente, de même durée. */
      previous: {
        from: utcDay(previousFrom),
        visits: previousViews._sum.views ?? 0,
        requests: previousRequests,
      },
      visits: {
        total: totalVisits,
        byDay: visitsByDay,
        topPages: topPages.map((p) => ({
          path: p.path,
          views: p._sum.views ?? 0,
        })),
      },
      requests: {
        total: totalRequests,
        byType: Object.fromEntries(byType.map((t) => [t.type, t._count])),
        byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
        byService: byService
          .map((s) => ({
            serviceId: s.serviceId,
            title: s.serviceId
              ? (localize(
                  services.find((x) => x.id === s.serviceId)?.title,
                  'fr',
                ) ?? 'Service supprimé')
              : 'Sans service',
            count: s._count,
          }))
          .sort((a, b) => b.count - a.count),
        won,
        lost,
        /** Demandes gagnées parmi celles clôturées (gagnées + perdues), en %. */
        winRate: ratio(won, won + lost),
        /** Demandes reçues pour 100 visites. */
        conversionRate: ratio(totalRequests, totalVisits),
      },
    };
  }
}

@ApiTags('Statistiques')
@Controller()
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  /** Appelé par le site à chaque page vue. Anonyme. */
  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @Post('public/analytics/pageview')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse()
  async pageView(@Body() dto: PageViewDto, @Req() req: Request) {
    await this.analytics.recordPageView(dto, req.get('user-agent'));
  }

  @RequirePermission('requests')
  @Get('admin/analytics/summary')
  summary(@Query() query: SummaryQueryDto) {
    return this.analytics.summary(query.days);
  }
}

@Module({ controllers: [AnalyticsController], providers: [AnalyticsService] })
export class AnalyticsModule {}
