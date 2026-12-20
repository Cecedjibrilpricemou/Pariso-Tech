import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditEntry {
  action: string;
  adminId?: string | null;
  entity?: string;
  entityId?: string;
  details?: Prisma.InputJsonValue;
  ipAddress?: string | null;
}

/**
 * Journal des actions du back office : qui a fait quoi, et quand.
 * Un échec d'écriture est signalé mais ne bloque jamais l'action elle-même.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async log(entry: AuditEntry): Promise<void> {
    try {
      await this.prisma.auditLog.create({ data: entry });
    } catch (error) {
      this.logger.error(
        `Journal d'audit non écrit (${entry.action})`,
        error as Error,
      );
    }
  }

  list(params: { take: number; skip: number }) {
    return this.prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: params.take,
      skip: params.skip,
      include: { admin: { select: { email: true } } },
    });
  }
}
