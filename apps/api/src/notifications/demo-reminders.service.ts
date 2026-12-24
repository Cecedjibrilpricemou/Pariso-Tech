import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { AppointmentStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  DEMO_INCLUDE,
  NotificationsService,
} from './notifications.service.js';

const HOUR = 60 * 60 * 1000;
/** Vérification toutes les 10 minutes. */
const TICK_MS = 10 * 60 * 1000;
/** Le rappel part dans les 24 heures avant la démo. */
const REMINDER_WINDOW_MS = 24 * HOUR;
/**
 * Pas de rappel pour une démo réservée moins de 30 heures avant :
 * l'e-mail de confirmation, tout récent, suffit.
 */
const MIN_BOOKING_AHEAD_MS = 30 * HOUR;
/** E-mail du matin à l'équipe, à partir de 7 h (Conakry = UTC toute l'année). */
const DIGEST_HOUR_UTC = 7;

/**
 * Rappels automatiques des démos, sans bibliothèque de tâches planifiées :
 * une vérification régulière dans le serveur de l'API. Chaque e-mail est
 * « réservé » en base avant l'envoi : jamais envoyé deux fois.
 */
@Injectable()
export class DemoRemindersService
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(DemoRemindersService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onApplicationBootstrap() {
    // Les tests appellent tick() eux-mêmes.
    if (process.env.VITEST) return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
    setTimeout(() => void this.tick(), 60_000).unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async tick(now = new Date()) {
    if (this.running) return { reminders: 0, digest: false };
    this.running = true;
    try {
      const reminders = await this.sendReminders(now);
      const digest = await this.sendDigest(now);
      return { reminders, digest };
    } catch (e) {
      this.logger.error(`Rappels de démo : ${(e as Error).message}`);
      return { reminders: 0, digest: false };
    } finally {
      this.running = false;
    }
  }

  /** Rappel au client, la veille de la démo. */
  private async sendReminders(now: Date) {
    const due = await this.prisma.appointment.findMany({
      where: {
        status: AppointmentStatus.BOOKED,
        reminderSentAt: null,
        request: { email: { not: null } },
        slot: {
          startsAt: {
            gt: now,
            lte: new Date(now.getTime() + REMINDER_WINDOW_MS),
          },
        },
      },
      include: DEMO_INCLUDE,
    });
    let sent = 0;
    for (const demo of due) {
      const ahead = demo.slot.startsAt.getTime() - demo.createdAt.getTime();
      if (ahead < MIN_BOOKING_AHEAD_MS) continue;
      const claimed = await this.prisma.appointment.updateMany({
        where: { id: demo.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (claimed.count === 0) continue;
      try {
        await this.notifications.sendDemoReminder(demo);
        sent++;
      } catch (e) {
        // Échec : la démo redevient à rappeler au prochain passage.
        await this.prisma.appointment.update({
          where: { id: demo.id },
          data: { reminderSentAt: null },
        });
        this.logger.error(
          `Rappel de la démo ${demo.id} non envoyé : ${(e as Error).message}`,
        );
      }
    }
    return sent;
  }

  /**
   * Le matin, à l'équipe : les démos du jour réservées avant 7 h (celles
   * réservées ensuite ont déjà fait l'objet d'une alerte de nouvelle demande).
   */
  private async sendDigest(now: Date) {
    if (now.getUTCHours() < DIGEST_HOUR_UTC) return false;
    const morning = new Date(now);
    morning.setUTCHours(DIGEST_HOUR_UTC, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setUTCHours(24, 0, 0, 0);
    const today = await this.prisma.appointment.findMany({
      where: {
        status: AppointmentStatus.BOOKED,
        ownerNotifiedAt: null,
        createdAt: { lt: morning },
        slot: { startsAt: { gt: now, lt: endOfDay } },
      },
      include: DEMO_INCLUDE,
      orderBy: { slot: { startsAt: 'asc' } },
    });
    if (today.length === 0) return false;
    const ids = today.map((d) => d.id);
    const claimed = await this.prisma.appointment.updateMany({
      where: { id: { in: ids }, ownerNotifiedAt: null },
      data: { ownerNotifiedAt: now },
    });
    if (claimed.count !== ids.length) return false;
    try {
      return await this.notifications.sendDemoDigest(today);
    } catch (e) {
      await this.prisma.appointment.updateMany({
        where: { id: { in: ids } },
        data: { ownerNotifiedAt: null },
      });
      this.logger.error(`E-mail du matin non envoyé : ${(e as Error).message}`);
      return false;
    }
  }
}
