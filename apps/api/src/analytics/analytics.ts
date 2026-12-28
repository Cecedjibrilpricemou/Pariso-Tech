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
import { ReplyAuthor, RequestStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';

const DAY = 86_400_000;

/** Première réponse de l'équipe à une demande. */
const FIRST_TEAM_REPLY = {
  where: { author: ReplyAuthor.TEAM },
  orderBy: { createdAt: 'asc' },
  take: 1,
  select: { createdAt: true },
} as const;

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

/** Médiane d'une liste de nombres, ou null si elle est vide. */
export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : Math.round((sorted[middle - 1] + sorted[middle]) / 2);
}

/** Minutes entre une demande et la première réponse de l'équipe, si elle existe. */
const responseMinutes = (r: {
  createdAt: Date;
  replies: { createdAt: Date }[];
}) =>
  r.replies[0]
    ? Math.max(
        0,
        Math.round(
          (r.replies[0].createdAt.getTime() - r.createdAt.getTime()) / 60_000,
        ),
      )
    : null;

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
      periodRequests,
      previousReplies,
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
      // Demandes de la période : par jour, gagnées, première réponse envoyée
      // depuis le back office (une réponse par WhatsApp ou téléphone n'y est pas).
      this.prisma.request.findMany({
        where: requestsWhere,
        select: {
          createdAt: true,
          status: true,
          replies: FIRST_TEAM_REPLY,
        },
      }),
      this.prisma.request.findMany({
        where: { createdAt: { gte: previousFrom, lt: from } },
        select: { createdAt: true, replies: FIRST_TEAM_REPLY },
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

    const requestsPerDay = new Map<string, { count: number; won: number }>();
    for (const r of periodRequests) {
      const day = utcDay(r.createdAt);
      const entry = requestsPerDay.get(day) ?? { count: 0, won: 0 };
      entry.count += 1;
      if (r.status === RequestStatus.WON) entry.won += 1;
      requestsPerDay.set(day, entry);
    }
    const requestsByDay = visitsByDay.map(({ day }) => ({
      day,
      ...(requestsPerDay.get(day) ?? { count: 0, won: 0 }),
    }));

    // Première réponse : médiane sur la période, et par tranche (un jour sur
    // 7 jours, une semaine au-delà) pour la petite courbe.
    const answered = periodRequests
      .map((r) => ({ createdAt: r.createdAt, minutes: responseMinutes(r) }))
      .filter(
        (r): r is { createdAt: Date; minutes: number } => r.minutes !== null,
      );
    const bucketDays = days <= 7 ? 1 : 7;
    const buckets = Array.from(
      { length: Math.ceil(days / bucketDays) },
      (_, i) => {
        const start = from.getTime() + i * bucketDays * DAY;
        const end = start + bucketDays * DAY;
        return {
          from: utcDay(new Date(start)),
          minutes: median(
            answered
              .filter((r) => {
                const t = r.createdAt.getTime();
                return t >= start && t < end;
              })
              .map((r) => r.minutes),
          ),
        };
      },
    );
    const previousAnswered = previousReplies
      .map(responseMinutes)
      .filter((m): m is number => m !== null);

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
        /** Demandes reçues et gagnées, jour par jour. */
        byDay: requestsByDay,
        /** Délai de la première réponse envoyée depuis le back office, en minutes. */
        firstResponse: {
          medianMinutes: median(answered.map((r) => r.minutes)),
          answered: answered.length,
          previousMedianMinutes: median(previousAnswered),
          trend: buckets,
        },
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
