import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service.js';
import { OwnerOnly } from '../auth/permissions.js';
import { SessionsService } from '../auth/sessions.service.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { requestMeta } from '../common/request-meta.js';
import { escapeHtml } from '../notifications/templates.js';
import { AdminService } from './admin.service.js';
import { ChangePasswordDto } from './dto/change-password.dto.js';
import { ChangeEmailDto, UpdateProfileDto } from './dto/profile.dto.js';
import { GenerateRecoveryCodesDto } from './dto/recovery-codes.dto.js';

/** Photo de profil : 5 Mo au plus. */
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;
import { AuditQueryDto } from './dto/accounts.dto.js';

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

  @Patch('profile')
  updateProfile(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: UpdateProfileDto,
    @Req() req: Request,
  ) {
    return this.admins.updateName(admin, dto.name, requestMeta(req).ipAddress);
  }

  @Post('profile/avatar')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_AVATAR_BYTES, files: 1 } }),
  )
  setAvatar(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Req() req: Request,
  ) {
    return this.admins.setAvatar(admin, file, requestMeta(req).ipAddress);
  }

  @Delete('profile/avatar')
  removeAvatar(@CurrentAdmin() admin: AuthenticatedAdmin, @Req() req: Request) {
    return this.admins.removeAvatar(admin, requestMeta(req).ipAddress);
  }

  /**
   * Membre : envoie par e-mail le code à saisir pour changer son mot de
   * passe ou son adresse (une fois par minute au plus).
   */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('profile/code')
  @HttpCode(HttpStatus.NO_CONTENT)
  async sendActionCode(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.admins.sendActionCode(admin, requestMeta(req));
  }

  /** Envoie un lien de confirmation à la nouvelle adresse. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('profile/email')
  requestEmailChange(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: ChangeEmailDto,
    @Req() req: Request,
  ) {
    return this.admins.requestEmailChange(admin, dto, requestMeta(req));
  }

  @Delete('profile/email')
  cancelEmailChange(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.admins.cancelEmailChange(admin);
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

  /** Codes de secours : 10 nouveaux codes, affichés une seule fois. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('recovery-codes')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.OK)
  generateRecoveryCodes(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: GenerateRecoveryCodesDto,
    @Req() req: Request,
  ) {
    return this.admins.generateRecoveryCodes(admin, dto, requestMeta(req));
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
  /** Journal d'activité : réservé au propriétaire. */
  @OwnerOnly()
  @Get('audit-logs')
  auditLogs(@Query() query: AuditQueryDto) {
    return this.audit.list({
      take: query.limit,
      skip: (query.page - 1) * query.limit,
      adminId: query.adminId,
    });
  }
}

/** Page minimale, sans lien vers le back office (son adresse reste secrète). */
function page(title: string, body: string) {
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)}</title></head><body style="margin:0;font-family:system-ui,sans-serif;background:#f2f4f7;color:#0a1a33;display:grid;place-items:center;min-height:100vh"><main style="background:#fff;border-radius:16px;padding:32px;max-width:420px;margin:16px"><h1 style="font-size:22px;margin:0 0 12px">${escapeHtml(title)}</h1>${body}</main></body></html>`;
}

/**
 * Lien envoyé à la nouvelle adresse. L'ouverture du lien ne change rien :
 * certaines messageries ouvrent les liens toutes seules. Il faut cliquer
 * sur le bouton de la page.
 */
@ApiTags('Compte administrateur')
@Controller('auth/email/confirm')
export class EmailConfirmController {
  constructor(private readonly admins: AdminService) {}

  @Public()
  @Get()
  show(@Query('token') token: string, @Res() res: Response) {
    const safe = encodeURIComponent(String(token ?? ''));
    res
      .type('html')
      .send(
        page(
          'Confirmer la nouvelle adresse',
          `<p style="margin:0 0 20px">Cliquez pour que cette adresse devienne celle de votre compte du back office.</p><form method="post" action="?token=${safe}"><button type="submit" style="width:100%;padding:12px;border:0;border-radius:8px;background:#f28c28;color:#0a1a33;font-weight:600;font-size:16px;cursor:pointer">Confirmer</button></form>`,
        ),
      );
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  async confirm(
    @Query('token') token: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const ok = await this.admins.confirmEmail(
      String(token ?? ''),
      requestMeta(req).ipAddress,
    );
    res
      .status(ok ? 200 : 400)
      .type('html')
      .send(
        ok
          ? page(
              'Adresse confirmée',
              '<p style="margin:0">C’est désormais l’adresse de votre compte. Toutes vos sessions ont été fermées : reconnectez-vous au back office avec cette adresse.</p>',
            )
          : page(
              'Lien invalide',
              '<p style="margin:0">Ce lien a expiré ou a déjà servi. Refaites la demande depuis votre profil.</p>',
            ),
      );
  }
}
