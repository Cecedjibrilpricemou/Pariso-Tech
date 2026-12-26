import { Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { SESSION_IDLE_MS, SESSION_MAX_MS } from './auth.constants.js';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/** Prolonge une session active au plus une fois par minute (moins d'écritures). */
const TOUCH_INTERVAL_MS = 60_000;

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Ouvre une session : le jeton va dans le cookie, son empreinte en base. */
  async create(
    adminId: string,
    meta: { ipAddress: string | null; userAgent: string | null },
  ) {
    const token = randomBytes(32).toString('base64url');
    const now = Date.now();
    const absoluteExpiresAt = new Date(now + SESSION_MAX_MS);
    const session = await this.prisma.session.create({
      data: {
        adminId,
        tokenHash: hashToken(token),
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: new Date(now + SESSION_IDLE_MS),
        absoluteExpiresAt,
      },
    });
    return { token, session };
  }

  /** Session valide correspondant au jeton, prolongée ; sinon null. */
  async validate(token: string) {
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(token) },
      include: {
        admin: {
          select: {
            id: true,
            email: true,
            totpEnabled: true,
            role: true,
            permissions: true,
            disabledAt: true,
          },
        },
      },
    });
    const now = new Date();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      session.absoluteExpiresAt <= now ||
      // Le propriétaire doit avoir l'application d'authentification ; les
      // membres se connectent avec un code reçu par e-mail.
      (session.admin.role === 'OWNER' && !session.admin.totpEnabled) ||
      session.admin.disabledAt
    ) {
      return null;
    }

    if (now.getTime() - session.lastUsedAt.getTime() > TOUCH_INTERVAL_MS) {
      const idleEnd = now.getTime() + SESSION_IDLE_MS;
      await this.prisma.session.update({
        where: { id: session.id },
        data: {
          lastUsedAt: now,
          expiresAt: new Date(
            Math.min(idleEnd, session.absoluteExpiresAt.getTime()),
          ),
        },
      });
    }
    return session;
  }

  listActive(adminId: string) {
    const now = new Date();
    return this.prisma.session.findMany({
      where: {
        adminId,
        revokedAt: null,
        expiresAt: { gt: now },
        absoluteExpiresAt: { gt: now },
      },
      orderBy: { lastUsedAt: 'desc' },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        createdAt: true,
        lastUsedAt: true,
      },
    });
  }

  /** Ferme une session de cet administrateur. Renvoie false si introuvable. */
  async revoke(adminId: string, sessionId: string) {
    const { count } = await this.prisma.session.updateMany({
      where: { id: sessionId, adminId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count > 0;
  }

  /** Ferme toutes les sessions, sauf éventuellement celle en cours. */
  async revokeAll(adminId: string, exceptSessionId?: string) {
    const { count } = await this.prisma.session.updateMany({
      where: {
        adminId,
        revokedAt: null,
        ...(exceptSessionId && { id: { not: exceptSessionId } }),
      },
      data: { revokedAt: new Date() },
    });
    return count;
  }
}
