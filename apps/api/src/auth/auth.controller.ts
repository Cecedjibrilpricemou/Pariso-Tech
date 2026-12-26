import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { requestMeta } from '../common/request-meta.js';
import { AuditService } from '../audit/audit.service.js';
import { AuthCookies } from './auth.cookies.js';
import { MFA_COOKIE } from './auth.constants.js';
import { AuthService, challengeTtlMs } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { TotpCodeDto } from './dto/totp-code.dto.js';
import { RecoveryCodeDto } from './dto/recovery-code.dto.js';
import { SessionsService } from './sessions.service.js';

/** 5 essais par minute et par IP sur les étapes de connexion. */
const STRICT = { default: { limit: 5, ttl: 60_000 } };

const challengeOf = (req: Request): string | undefined => {
  const value: unknown = req.cookies?.[MFA_COOKIE];
  return typeof value === 'string' ? value : undefined;
};

@ApiTags('Connexion')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly cookies: AuthCookies,
    private readonly audit: AuditService,
  ) {}

  /** Étape 1 : e-mail et mot de passe. */
  @Public()
  @Throttle(STRICT)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({
    description:
      "Mot de passe correct : { next: 'totp' } ou { next: 'totp_setup' } à la première connexion (propriétaire), { next: 'email_code' } pour un membre (code envoyé par e-mail).",
  })
  @ApiUnauthorizedResponse({ description: 'E-mail ou mot de passe incorrect.' })
  @ApiTooManyRequestsResponse({ description: 'Trop de tentatives.' })
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { step, challenge } = await this.auth.checkPassword(
      dto.email,
      dto.password,
      requestMeta(req),
    );
    this.cookies.setChallenge(res, challenge, challengeTtlMs(step));
    return { next: step };
  }

  /** Étape 2 d'un membre : code à 6 chiffres reçu par e-mail. Ouvre la session. */
  @Public()
  @Throttle(STRICT)
  @Post('email-code')
  @HttpCode(HttpStatus.OK)
  @ApiUnauthorizedResponse({
    description: 'Code incorrect, déjà utilisé, ou délai de 10 minutes dépassé.',
  })
  @ApiTooManyRequestsResponse({
    description: 'Cinq essais ratés avec ce code : il faut en demander un autre.',
  })
  async verifyEmailCode(
    @Body() dto: TotpCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const adminId = await this.auth.readChallenge(
      challengeOf(req),
      'email_code',
    );
    const { token, session, admin } = await this.auth.verifyEmailCodeAndLogin(
      adminId,
      dto.code,
      requestMeta(req),
    );
    this.cookies.clearChallenge(res);
    this.cookies.setSession(res, token, session.absoluteExpiresAt);
    return this.auth.identity(admin.id);
  }

  /** Membre : renvoie un nouveau code (une fois par minute, 5 par quart d'heure). */
  @Public()
  @Throttle(STRICT)
  @Post('email-code/resend')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Nouveau code envoyé.' })
  @ApiTooManyRequestsResponse({ description: 'Nouveau code demandé trop tôt.' })
  async resendEmailCode(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const adminId = await this.auth.readChallenge(
      challengeOf(req),
      'email_code',
    );
    await this.auth.resendLoginCode(adminId, requestMeta(req));
    // Nouveau code valable 10 minutes : le jeton temporaire aussi.
    const challenge = await this.auth.signChallenge(adminId, 'email_code');
    this.cookies.setChallenge(res, challenge, challengeTtlMs('email_code'));
  }

  /** Étape 2 : code à 6 chiffres. Ouvre la session. */
  @Public()
  @Throttle(STRICT)
  @Post('totp')
  @HttpCode(HttpStatus.OK)
  @ApiUnauthorizedResponse({
    description: 'Code incorrect, déjà utilisé, ou délai de 5 minutes dépassé.',
  })
  async verifyTotp(
    @Body() dto: TotpCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const adminId = await this.auth.readChallenge(challengeOf(req), 'totp');
    const { token, session, admin } = await this.auth.verifyTotpAndLogin(
      adminId,
      dto.code,
      requestMeta(req),
    );
    this.cookies.clearChallenge(res);
    this.cookies.setSession(res, token, session.absoluteExpiresAt);
    return this.auth.identity(admin.id);
  }

  /** Étape 2 sans le téléphone : un code de secours. Ouvre la session. */
  @Public()
  @Throttle(STRICT)
  @Post('totp/recovery')
  @HttpCode(HttpStatus.OK)
  @ApiUnauthorizedResponse({
    description: 'Code de secours incorrect ou déjà utilisé.',
  })
  async verifyRecovery(
    @Body() dto: RecoveryCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const adminId = await this.auth.readChallenge(challengeOf(req), 'totp');
    const { token, session, admin } = await this.auth.verifyRecoveryAndLogin(
      adminId,
      dto.code,
      requestMeta(req),
    );
    this.cookies.clearChallenge(res);
    this.cookies.setSession(res, token, session.absoluteExpiresAt);
    return this.auth.identity(admin.id);
  }

  /** Première connexion : QR code à scanner dans l'appli d'authentification. */
  @Public()
  @Throttle(STRICT)
  @Get('totp/setup')
  @ApiOkResponse({
    description:
      'QR code (image data URL), lien otpauth et clé à saisir à la main.',
  })
  async totpSetup(@Req() req: Request) {
    const adminId = await this.auth.readChallenge(
      challengeOf(req),
      'totp_setup',
    );
    return this.auth.startTotpSetup(adminId);
  }

  /** Première connexion : premier code, active la 2FA et ouvre la session. */
  @Public()
  @Throttle(STRICT)
  @Post('totp/setup')
  @HttpCode(HttpStatus.OK)
  async confirmTotpSetup(
    @Body() dto: TotpCodeDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const adminId = await this.auth.readChallenge(
      challengeOf(req),
      'totp_setup',
    );
    const { token, session, admin } = await this.auth.confirmTotpSetup(
      adminId,
      dto.code,
      requestMeta(req),
    );
    this.cookies.clearChallenge(res);
    this.cookies.setSession(res, token, session.absoluteExpiresAt);
    return this.auth.identity(admin.id);
  }

  /** Administrateur connecté (sert au back office pour savoir si la session est active). */
  @Get('me')
  me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.auth.identity(admin.id);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Session fermée.' })
  async logout(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    await this.sessions.revoke(admin.id, admin.sessionId);
    await this.audit.log({
      action: 'auth.logout',
      adminId: admin.id,
      ipAddress: requestMeta(req).ipAddress,
    });
    this.cookies.clearSession(res);
  }
}
