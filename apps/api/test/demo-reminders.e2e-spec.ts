import { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types.js';
import type { MockInstance } from 'vitest';
import { DemoRemindersService } from '../src/notifications/demo-reminders.service.js';
import { MailerService } from '../src/notifications/mailer.service.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './helpers.js';

const HOUR = 3_600_000;

/**
 * Rappels de démo. Les démos sont placées en 2031 et l'heure est imposée :
 * les autres tests (démos dans les 60 jours) ne sont jamais concernés.
 */
describe('Rappels de démo (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let reminders: DemoRemindersService;
  let send: MockInstance<MailerService['send']>;
  const slotIds: string[] = [];
  const requestIds: string[] = [];
  let minute = Math.floor(Math.random() * 500);

  async function demo(start: Date, opts: { bookedAt?: Date; email?: string | null; locale?: string } = {}) {
    // Minutes uniques : startsAt est unique en base.
    const startsAt = new Date(start.getTime() + minute++ * 1000);
    const slot = await prisma.demoSlot.create({
      data: { startsAt, endsAt: new Date(startsAt.getTime() + HOUR / 2) },
    });
    const request = await prisma.request.create({
      data: {
        type: 'DEMO',
        fullName: 'Awa Test',
        email: opts.email === undefined ? 'awa@exemple.test' : opts.email,
        phone: '+224620000000',
        channel: 'EMAIL',
        locale: opts.locale ?? 'fr',
      },
    });
    slotIds.push(slot.id);
    requestIds.push(request.id);
    return prisma.appointment.create({
      data: {
        slotId: slot.id,
        requestId: request.id,
        createdAt: opts.bookedAt ?? new Date(startsAt.getTime() - 5 * 24 * HOUR),
      },
    });
  }

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
    reminders = app.get(DemoRemindersService);
  });

  beforeEach(() => {
    send = vi.spyOn(app.get(MailerService), 'send').mockResolvedValue();
  });

  afterEach(async () => {
    send.mockRestore();
    await prisma.appointment.deleteMany({ where: { requestId: { in: requestIds } } });
    await prisma.request.deleteMany({ where: { id: { in: requestIds } } });
    await prisma.demoSlot.deleteMany({ where: { id: { in: slotIds } } });
    requestIds.length = 0;
    slotIds.length = 0;
  });

  afterAll(() => app.close());

  it('envoie le rappel la veille, une seule fois, avec le fichier calendrier', async () => {
    const now = new Date('2031-05-12T05:00:00Z');
    const tomorrow = await demo(new Date('2031-05-13T03:00:00Z'));
    const later = await demo(new Date('2031-05-15T10:00:00Z'));

    const first = await reminders.tick(now);
    expect(first.reminders).toBe(1);
    expect(send).toHaveBeenCalledTimes(1);
    const mail = send.mock.calls[0][0];
    expect(mail.to).toBe('awa@exemple.test');
    expect(mail.subject).toMatch(/^Rappel : votre démo Pariso Tech le /);
    expect(mail.attachments?.[0]).toMatchObject({ filename: 'demo-pariso-tech.ics' });
    expect(mail.attachments?.[0].content).toContain(`UID:${tomorrow.id}@pariso.tech`);

    const row = await prisma.appointment.findUniqueOrThrow({ where: { id: tomorrow.id } });
    expect(row.reminderSentAt).not.toBeNull();
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: later.id } })).reminderSentAt).toBeNull();

    // Second passage : rien de plus.
    send.mockClear();
    expect((await reminders.tick(new Date(now.getTime() + 10 * 60_000))).reminders).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('rappel en anglais pour un client du site anglais', async () => {
    await demo(new Date('2031-06-02T04:00:00Z'), { locale: 'en' });
    await reminders.tick(new Date('2031-06-01T06:00:00Z'));
    const mail = send.mock.calls[0][0];
    expect(mail.subject).toMatch(/^Reminder: your Pariso Tech demo on /);
    expect(mail.attachments?.[0].filename).toBe('pariso-tech-demo.ics');
  });

  it('pas de rappel pour une démo réservée au dernier moment, ni sans e-mail', async () => {
    const start = new Date('2031-07-02T04:00:00Z');
    await demo(start, { bookedAt: new Date(start.getTime() - 10 * HOUR) });
    await demo(new Date('2031-07-02T05:00:00Z'), { email: null });
    expect((await reminders.tick(new Date('2031-07-01T06:00:00Z'))).reminders).toBe(0);
    expect(send).not.toHaveBeenCalled();
  });

  it('un échec d’envoi laisse la démo à rappeler au passage suivant', async () => {
    const a = await demo(new Date('2031-08-02T04:00:00Z'));
    send.mockRejectedValueOnce(new Error('SMTP indisponible'));
    expect((await reminders.tick(new Date('2031-08-01T06:00:00Z'))).reminders).toBe(0);
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: a.id } })).reminderSentAt).toBeNull();
    expect((await reminders.tick(new Date('2031-08-01T06:10:00Z'))).reminders).toBe(1);
  });

  it('le matin, l’équipe reçoit les démos du jour, une seule fois', async () => {
    const settings = await prisma.setting.findUnique({ where: { key: 'notifications' } });
    await prisma.setting.upsert({
      where: { key: 'notifications' },
      create: { key: 'notifications', value: { alertEmail: 'equipe@exemple.test' } },
      update: { value: { alertEmail: 'equipe@exemple.test' } },
    });
    try {
      await demo(new Date('2031-09-10T15:00:00Z'));
      await demo(new Date('2031-09-10T10:00:00Z'));
      await demo(new Date('2031-09-11T10:00:00Z'));

      // Avant 7 h : rien.
      expect((await reminders.tick(new Date('2031-09-10T06:30:00Z'))).digest).toBe(false);
      send.mockClear();

      expect((await reminders.tick(new Date('2031-09-10T07:05:00Z'))).digest).toBe(true);
      const digest = send.mock.calls.find((c) => c[0].to === 'equipe@exemple.test')![0];
      expect(digest.subject).toBe('Pariso Tech : 2 démos aujourd’hui');
      // Triées par heure (quelques secondes d'écart ajoutées par demo()).
      expect(digest.text.indexOf('Heure : 10:')).toBeGreaterThan(-1);
      expect(digest.text.indexOf('Heure : 10:')).toBeLessThan(digest.text.indexOf('Heure : 15:'));

      send.mockClear();
      expect((await reminders.tick(new Date('2031-09-10T07:15:00Z'))).digest).toBe(false);
    } finally {
      if (settings) await prisma.setting.update({ where: { key: 'notifications' }, data: { value: settings.value ?? {} } });
      else await prisma.setting.delete({ where: { key: 'notifications' } });
    }
  });
});
