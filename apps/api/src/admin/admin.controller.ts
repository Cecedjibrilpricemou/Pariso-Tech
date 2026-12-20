import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AuditService } from '../audit/audit.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { requestMeta } from '../common/request-meta.js';
import { AdminService } from './admin.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { PaginationQueryDto } from './dto/pagination-query.dto.js';

/** Votre compte : profil, mot de passe, appareils connectés, journal. */
@ApiTags('Compte administrateur')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly admins: AdminService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  @Get('profile')
  profile(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.admins.profile(admin.id);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Patch('password')
  @HttpCode(HttpStatus.NO_CONTENT)
  async changePassword(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: ChangePasswordDto,
    @Req() req: Request,
  ) {
    await this.admins.changePassword(admin, dto, requestMeta(req));
  }

  /** Appareils connectés. */
  @Get('sessions')
  async listSessions(@CurrentAdmin() admin: AuthenticatedAdmin) {
    const sessions = await this.sessions.listActive(admin.id);
    return sessions.map((s) => ({ ...s, current: s.id === admin.sessionId }));
  }

  /** Déconnecte un appareil. */
  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async revokeSession(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    if (!(await this.sessions.revoke(admin.id, id))) {
      throw new NotFoundException('Session introuvable.');
    }
    await this.audit.log({
      action: 'admin.session.revoked',
      adminId: admin.id,
      entity: 'session',
      entityId: id,
      ipAddress: requestMeta(req).ipAddress,
    });
  }

  /** Déconnecte tous les autres appareils. */
  @Post('sessions/revoke-others')
  async revokeOthers(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    const closed = await this.sessions.revokeAll(admin.id, admin.sessionId);
    await this.audit.log({
      action: 'admin.sessions.revoked',
      adminId: admin.id,
      details: { closed },
      ipAddress: requestMeta(req).ipAddress,
    });
    return { closed };
  }

  /** Journal des actions, du plus récent au plus ancien. */
  @Get('audit-logs')
  auditLogs(@Query() query: PaginationQueryDto) {
    return this.audit.list({
      take: query.limit,
      skip: (query.page - 1) * query.limit,
    });
  }
}
