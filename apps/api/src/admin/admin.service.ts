import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import argon2 from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import { AuthService, type RequestMeta } from '../auth/auth.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import type { AuthenticatedAdmin } from '../common/decorators/current-admin.decorator.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async profile(adminId: string) {
    return this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        totpEnabled: true,
        lastLoginAt: true,
        passwordChangedAt: true,
      },
    });
  }

  /**
   * Change le mot de passe : exige l'ancien et un code 2FA,
   * puis ferme toutes les autres sessions.
   */
  async changePassword(
    current: AuthenticatedAdmin,
    dto: ChangePasswordDto,
    meta: RequestMeta,
  ) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
    });
    if (!(await argon2.verify(admin.passwordHash, dto.currentPassword))) {
      throw new UnauthorizedException('Mot de passe actuel incorrect.');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException(
        "Le nouveau mot de passe doit être différent de l'ancien.",
      );
    }
    await this.auth.assertValidTotp(admin, dto.code, meta);

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        passwordHash: await argon2.hash(dto.newPassword, {
          type: argon2.argon2id,
        }),
        passwordChangedAt: new Date(),
      },
    });
    const closed = await this.sessions.revokeAll(admin.id, current.sessionId);
    await this.audit.log({
      action: 'admin.password.changed',
      adminId: admin.id,
      details: { closedSessions: closed },
      ipAddress: meta.ipAddress,
    });
  }
}
