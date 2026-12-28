import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { AuditService } from '../audit/audit.service.js';
import type { Admin } from '../generated/prisma/client.js';
import { UPLOADS_URL_PREFIX } from '../media/media.constants.js';
import { MailerService } from '../notifications/mailer.service.js';
import { escapeHtml, layout } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  EMAIL_CODE_TTL_MS,
  LOCK_DURATION_MS,
  MAX_FAILED_LOGINS,
  MFA_CHALLENGE_TTL_MS,
  SECURITY_SETTING,
} from './auth.constants.js';
import {
  type EmailCodeCheck,
  type EmailCodePurpose,
  EmailCodeService,
} from './email-code.service.js';
import { hashRecoveryCode } from './recovery-codes.js';
import { SessionsService } from './sessions.service.js';
import { TotpService } from './totp.service.js';

/**
 * Étape suivante après le mot de passe : code de l'application
 * (propriétaire) ou code reçu par e-mail (membres).
 */
export type MfaStep = 'totp' | 'totp_setup' | 'email_code';

interface MfaChallenge {
  sub: string;
  purpose: MfaStep;
}

export interface RequestMeta {
  ipAddress: string | null;
  userAgent: string | null;
}

const INVALID_CREDENTIALS = 'E-mail ou mot de passe incorrect.';
const INVALID_CODE = 'Code incorrect ou déjà utilisé.';
const EXPIRED_EMAIL_CODE =
  'Ce code a expiré ou a déjà servi. Demandez un nouveau code.';
const TOO_MANY_EMAIL_CODE_TRIES =
  'Trop d’essais avec ce code. Demandez un nouveau code.';

/**
 * Connexion du back office en deux étapes :
 * 1. e-mail + mot de passe → jeton temporaire (cookie) ;
 * 2. code à 6 chiffres → session.
 * Le propriétaire saisit le code de son application d'authentification
 * (QR code à scanner la toute première fois). Les membres reçoivent un
 * code par e-mail, sans application à installer.
 */
@Injectable()
export class AuthService {
  /** Haché factice : un e-mail inconnu prend autant de temps qu'un vrai. */
  private readonly dummyHash = argon2.hash('pariso-tech-dummy-password');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly totp: TotpService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly emailCodes: EmailCodeService,
  ) {}

  private readonly logger = new Logger(AuthService.name);

  /** Onglet Sécurité du propriétaire : application d'authentification exigée pour tous. */
  async requireTotp() {
    const row = await this.prisma.setting.findUnique({
      where: { key: SECURITY_SETTING },
    });
    return (row?.value as { requireTotp?: unknown } | null)?.requireTotp === true;
  }

  /** Le propriétaire garde toujours l'application ; les membres, si elle est exigée. */
  async usesTotp(admin: Pick<Admin, 'role'>) {
    return admin.role === 'OWNER' || (await this.requireTotp());
  }

  /** « totp » : application d'authentification ; « email » : code par e-mail. */
  async secondFactorOf(role: Admin['role']) {
    return (await this.usesTotp({ role })) ? ('totp' as const) : ('email' as const);
  }

  private async assertUsesTotp(admin: Admin) {
    if (!(await this.usesTotp(admin))) {
      throw new UnauthorizedException(
        'Reconnectez-vous avec votre mot de passe.',
      );
    }
  }

  /** Étape 1 : vérifie le mot de passe et renvoie l'étape suivante. */
  async checkPassword(email: string, password: string, meta: RequestMeta) {
    const admin = await this.prisma.admin.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    if (!admin) {
      await argon2.verify(await this.dummyHash, password);
      await this.audit.log({
        action: 'auth.login.failed',
        details: { reason: 'unknown_email' },
        ...ip(meta),
      });
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    this.assertNotLocked(admin);

    if (!(await argon2.verify(admin.passwordHash, password))) {
      await this.recordFailure(admin, meta, 'wrong_password');
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    if (admin.disabledAt) {
      await this.audit.log({
        action: 'auth.login.failed',
        adminId: admin.id,
        details: { reason: 'disabled' },
        ...ip(meta),
      });
      throw new UnauthorizedException(
        'Ce compte est bloqué. Contactez le propriétaire du back office.',
      );
    }

    let step: MfaStep;
    if (await this.usesTotp(admin)) {
      step = admin.totpEnabled ? 'totp' : 'totp_setup';
    } else {
      step = 'email_code';
      await this.emailCodes.send(admin, 'login', { reuseRecent: true });
    }
    return { step, challenge: await this.signChallenge(admin.id, step) };
  }

  /** Jeton temporaire : 5 minutes, 10 pour le code reçu par e-mail. */
  signChallenge(adminId: string, step: MfaStep) {
    return this.jwt.signAsync(
      { sub: adminId, purpose: step } satisfies MfaChallenge,
      { expiresIn: challengeTtlMs(step) / 1000 },
    );
  }

  /** Membre : nouveau code de connexion par e-mail (1 par minute au plus). */
  async resendLoginCode(adminId: string, meta: RequestMeta) {
    const admin = await this.loginCandidate(adminId);
    await this.emailCodes.send(admin, 'login');
    await this.audit.log({
      action: 'auth.email_code.resent',
      adminId: admin.id,
      ...ip(meta),
    });
  }

  /** Membre : vérifie le code reçu par e-mail et ouvre la session. */
  async verifyEmailCodeAndLogin(
    adminId: string,
    code: string,
    meta: RequestMeta,
  ) {
    const admin = await this.loginCandidate(adminId);
    await this.assertValidEmailCode(admin, 'login', code, meta);
    return this.openSession(admin, meta);
  }

  /** Membre actif, non bloqué, qui a passé l'étape du mot de passe. */
  private async loginCandidate(adminId: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    // Application exigée depuis l'étape du mot de passe : le code par e-mail ne sert plus.
    if (admin.role !== 'MEMBER' || admin.disabledAt || (await this.requireTotp())) {
      throw new UnauthorizedException(
        'Reconnectez-vous avec votre mot de passe.',
      );
    }
    this.assertNotLocked(admin);
    return admin;
  }

  /** Membre, action sensible : envoie un code de confirmation par e-mail. */
  async sendActionCode(admin: Admin, meta: RequestMeta) {
    if (await this.usesTotp(admin)) {
      throw new ForbiddenException(
        'Votre compte utilise le code de l’application d’authentification.',
      );
    }
    this.assertNotLocked(admin);
    await this.emailCodes.send(admin, 'action');
    await this.audit.log({
      action: 'auth.email_code.sent',
      adminId: admin.id,
      details: { purpose: 'action' },
      ...ip(meta),
    });
  }

  /**
   * Code d'une action sensible (mot de passe, e-mail, invitation…) :
   * application d'authentification pour le propriétaire (et pour tous si
   * l'onglet Sécurité l'exige), sinon code reçu par e-mail. Un code accepté
   * ne peut plus resservir.
   */
  async assertSecondFactor(admin: Admin, code: string, meta: RequestMeta) {
    if (await this.usesTotp(admin)) return this.assertValidTotp(admin, code, meta);
    return this.assertValidEmailCode(admin, 'action', code, meta);
  }

  private async assertValidEmailCode(
    admin: Admin,
    purpose: EmailCodePurpose,
    code: string,
    meta: RequestMeta,
  ) {
    this.assertNotLocked(admin);
    const result: EmailCodeCheck = await this.emailCodes.verify(
      admin.id,
      purpose,
      code,
    );
    if (result === 'ok') return;
    if (result !== 'expired') {
      await this.recordFailure(admin, meta, 'wrong_email_code');
    }
    if (result === 'too_many') {
      throw new HttpException(
        TOO_MANY_EMAIL_CODE_TRIES,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    throw new UnauthorizedException(
      result === 'expired' ? EXPIRED_EMAIL_CODE : INVALID_CODE,
    );
  }

  /** Lit le jeton temporaire et vérifie qu'il correspond à l'étape attendue. */
  async readChallenge(
    token: string | undefined,
    purpose: MfaStep,
  ): Promise<string> {
    if (!token) {
      throw new UnauthorizedException(
        'Reconnectez-vous avec votre mot de passe.',
      );
    }
    try {
      const payload = await this.jwt.verifyAsync<MfaChallenge>(token);
      if (payload.purpose !== purpose) throw new Error('mauvaise étape');
      return payload.sub;
    } catch {
      throw new UnauthorizedException(
        'Délai dépassé, reconnectez-vous avec votre mot de passe.',
      );
    }
  }

  /** Première connexion : crée la clé 2FA et renvoie le QR code à scanner. */
  async startTotpSetup(adminId: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    await this.assertUsesTotp(admin);
    if (admin.totpEnabled) {
      throw new ConflictException(
        'La vérification en deux étapes est déjà activée.',
      );
    }
    const { secret, encrypted } = this.totp.createSecret();
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { totpSecret: encrypted },
    });
    return this.totp.buildSetup(admin.email, secret);
  }

  /** Première connexion : valide le premier code, active la 2FA, ouvre la session. */
  async confirmTotpSetup(adminId: string, code: string, meta: RequestMeta) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    await this.assertUsesTotp(admin);
    if (admin.totpEnabled) {
      throw new ConflictException(
        'La vérification en deux étapes est déjà activée.',
      );
    }
    if (!admin.totpSecret) {
      throw new UnauthorizedException("Affichez d'abord le QR code.");
    }
    this.assertNotLocked(admin);

    const step = await this.totp.verify(admin.totpSecret, code);
    if (step === null) {
      await this.recordFailure(admin, meta, 'wrong_totp_setup');
      throw new UnauthorizedException(INVALID_CODE);
    }

    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { totpEnabled: true, totpLastUsedStep: step },
    });
    await this.audit.log({
      action: 'auth.totp.enabled',
      adminId: admin.id,
      ...ip(meta),
    });
    return this.openSession(admin, meta);
  }

  /** Étape 2 : vérifie le code à 6 chiffres et ouvre la session. */
  async verifyTotpAndLogin(adminId: string, code: string, meta: RequestMeta) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    await this.assertValidTotp(admin, code, meta);
    return this.openSession(admin, meta);
  }

  /**
   * Étape 2 sans le téléphone : un code de secours remplace le code à
   * 6 chiffres. Il est retiré de la liste dès qu'il sert.
   */
  async verifyRecoveryAndLogin(
    adminId: string,
    code: string,
    meta: RequestMeta,
  ) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
    });
    await this.consumeRecoveryCode(admin, code, meta);
    return this.openSession(admin, meta);
  }

  /**
   * Mot de passe oublié d'un compte à application : le code à 6 chiffres,
   * ou un code de secours (téléphone perdu). L'accès à la boîte mail ne
   * suffit donc pas pour prendre le compte.
   */
  async assertTotpOrRecovery(admin: Admin, code: string, meta: RequestMeta) {
    if (/^\d{6}$/.test(code)) return this.assertValidTotp(admin, code, meta);
    await this.consumeRecoveryCode(admin, code, meta);
  }

  /** Retire un code de secours valable de la liste, ou compte l'échec. */
  private async consumeRecoveryCode(admin: Admin, code: string, meta: RequestMeta) {
    await this.assertUsesTotp(admin);
    this.assertNotLocked(admin);
    const hash = hashRecoveryCode(code);
    // Retrait atomique : deux connexions simultanées avec le même code
    // ne peuvent pas réussir toutes les deux.
    const rows = await this.prisma.$queryRaw<{ left: number }[]>`
      UPDATE "admins"
      SET "totpRecoveryCodes" = array_remove("totpRecoveryCodes", ${hash})
      WHERE "id" = ${admin.id}::uuid AND ${hash} = ANY("totpRecoveryCodes")
      RETURNING cardinality("totpRecoveryCodes") AS "left"`;
    if (rows.length === 0) {
      await this.recordFailure(admin, meta, 'wrong_recovery_code');
      throw new UnauthorizedException(INVALID_CODE);
    }
    const left = Number(rows[0].left);
    await this.audit.log({
      action: 'auth.recovery_code.used',
      adminId: admin.id,
      details: { left },
      ...ip(meta),
    });
    this.alertRecoveryCodeUsed(admin.email, left, meta);
  }

  /** Prévient par e-mail ; un échec d'envoi ne bloque pas la connexion. */
  private alertRecoveryCodeUsed(to: string, left: number, meta: RequestMeta) {
    const rest =
      left === 0
        ? 'Il ne vous reste aucun code : créez-en de nouveaux depuis votre profil.'
        : `Il vous reste ${left} code${left > 1 ? 's' : ''}.`;
    const where = meta.ipAddress ? ` (adresse IP ${meta.ipAddress})` : '';
    void this.mailer
      .send({
        to,
        subject: 'Pariso Tech : code de secours utilisé',
        html: layout(
          'Code de secours utilisé',
          `<p style="margin:0 0 12px">Un code de secours vient de servir à vous connecter au back office${escapeHtml(where)}. ${escapeHtml(rest)}</p>` +
            `<p style="margin:0">Si ce n’est pas vous, changez tout de suite votre mot de passe et créez de nouveaux codes depuis votre profil.</p>`,
        ),
        text: `Un code de secours vient de servir à vous connecter au back office${where}. ${rest}\n\nSi ce n’est pas vous, changez tout de suite votre mot de passe et créez de nouveaux codes depuis votre profil.`,
      })
      .catch((e: Error) =>
        this.logger.error(`Alerte code de secours non envoyée : ${e.message}`),
      );
  }

  /** Ce que le back office affiche de la personne connectée. */
  async identity(adminId: string) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        name: true,
        avatarFile: true,
        role: true,
        permissions: true,
        totpRecoveryCodes: true,
      },
    });
    return {
      id: admin.id,
      email: admin.email,
      name: admin.name,
      role: admin.role,
      permissions: admin.permissions,
      secondFactor: await this.secondFactorOf(admin.role),
      recoveryCodesLeft: admin.totpRecoveryCodes.length,
      avatarUrl: admin.avatarFile
        ? `${UPLOADS_URL_PREFIX}/${admin.avatarFile}`
        : null,
    };
  }

  async assertValidTotp(admin: Admin, code: string, meta: RequestMeta) {
    await this.assertUsesTotp(admin);
    this.assertNotLocked(admin);
    if (!admin.totpEnabled || !admin.totpSecret) {
      throw new UnauthorizedException(
        "La vérification en deux étapes n'est pas activée.",
      );
    }
    const step = await this.totp.verify(
      admin.totpSecret,
      code,
      admin.totpLastUsedStep,
    );
    if (step === null) {
      await this.recordFailure(admin, meta, 'wrong_totp');
      throw new UnauthorizedException(INVALID_CODE);
    }
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { totpLastUsedStep: step },
    });
  }

  private async openSession(admin: Admin, meta: RequestMeta) {
    const { token, session } = await this.sessions.create(admin.id, meta);
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    await this.audit.log({
      action: 'auth.login.success',
      adminId: admin.id,
      ...ip(meta),
    });
    return { token, session, admin: { id: admin.id, email: admin.email } };
  }

  private assertNotLocked(admin: Admin) {
    if (admin.lockedUntil && admin.lockedUntil > new Date()) {
      const minutes = Math.ceil(
        (admin.lockedUntil.getTime() - Date.now()) / 60_000,
      );
      throw new HttpException(
        `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Compte l'échec ; au 5e consécutif, bloque le compte 15 minutes. */
  private async recordFailure(admin: Admin, meta: RequestMeta, reason: string) {
    const failures = admin.failedLoginCount + 1;
    const locked = failures >= MAX_FAILED_LOGINS;
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: locked
        ? {
            failedLoginCount: 0,
            lockedUntil: new Date(Date.now() + LOCK_DURATION_MS),
          }
        : { failedLoginCount: failures },
    });
    await this.audit.log({
      action: 'auth.login.failed',
      adminId: admin.id,
      details: { reason },
      ...ip(meta),
    });
    if (locked) {
      await this.audit.log({
        action: 'auth.locked',
        adminId: admin.id,
        ...ip(meta),
      });
    }
  }
}

const ip = (meta: RequestMeta) => ({ ipAddress: meta.ipAddress });

/** Durée du jeton temporaire selon l'étape. */
export const challengeTtlMs = (step: MfaStep) =>
  step === 'email_code' ? EMAIL_CODE_TTL_MS : MFA_CHALLENGE_TTL_MS;

