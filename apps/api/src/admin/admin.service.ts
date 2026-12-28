import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { AuthService, type RequestMeta } from '../auth/auth.service.js';
import { generateRecoveryCodes } from '../auth/recovery-codes.js';
import { SessionsService } from '../auth/sessions.service.js';
import type { AuthenticatedAdmin } from '../common/decorators/current-admin.decorator.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { UPLOADS_URL_PREFIX } from '../media/media.constants.js';
import { MediaService } from '../media/media.service.js';
import { MailerService } from '../notifications/mailer.service.js';
import { button, escapeHtml, layout } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { ChangeEmailDto } from './dto/profile.dto.js';
import type { GenerateRecoveryCodesDto } from './dto/recovery-codes.dto.js';

/** Durée de validité du lien de confirmation d'une nouvelle adresse. */
const EMAIL_TOKEN_TTL_MS = 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export const avatarUrl = (file: string | null) =>
  file ? `${UPLOADS_URL_PREFIX}/${file}` : null;

@Injectable()
export class AdminService {
  private readonly logger = new Logger(AdminService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async profile(adminId: string) {
    const {
      avatarFile,
      emailTokenExpires,
      pendingEmail,
      totpRecoveryCodes,
      role,
      ...admin
    } =
      await this.prisma.admin.findUniqueOrThrow({
        where: { id: adminId },
        select: {
          id: true,
          email: true,
          name: true,
          avatarFile: true,
          pendingEmail: true,
          emailTokenExpires: true,
          role: true,
          totpEnabled: true,
          lastLoginAt: true,
          passwordChangedAt: true,
          totpRecoveryCodes: true,
        },
      });
    const pending =
      pendingEmail && emailTokenExpires && emailTokenExpires > new Date()
        ? pendingEmail
        : null;
    return {
      ...admin,
      avatarUrl: avatarUrl(avatarFile),
      pendingEmail: pending,
      secondFactor: await this.auth.secondFactorOf(role),
      recoveryCodesLeft: totpRecoveryCodes.length,
    };
  }

  async updateName(current: AuthenticatedAdmin, name: string, ip?: string | null) {
    const value = name.trim() || null;
    await this.prisma.admin.update({
      where: { id: current.id },
      data: { name: value },
    });
    await this.audit.log({
      action: 'admin.profile.updated',
      adminId: current.id,
      ipAddress: ip,
    });
    return this.profile(current.id);
  }

  /** Nouvelle photo : l'ancienne est supprimée du disque. */
  async setAvatar(
    current: AuthenticatedAdmin,
    file: Express.Multer.File | undefined,
    ip?: string | null,
  ) {
    const name = await this.media.saveAvatar(file);
    const before = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
      select: { avatarFile: true },
    });
    await this.prisma.admin.update({
      where: { id: current.id },
      data: { avatarFile: name },
    });
    if (before.avatarFile) await this.media.removePublicFile(before.avatarFile);
    await this.audit.log({
      action: 'admin.avatar.updated',
      adminId: current.id,
      ipAddress: ip,
    });
    return this.profile(current.id);
  }

  async removeAvatar(current: AuthenticatedAdmin, ip?: string | null) {
    const before = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
      select: { avatarFile: true },
    });
    if (!before.avatarFile) return this.profile(current.id);
    await this.prisma.admin.update({
      where: { id: current.id },
      data: { avatarFile: null },
    });
    await this.media.removePublicFile(before.avatarFile);
    await this.audit.log({
      action: 'admin.avatar.removed',
      adminId: current.id,
      ipAddress: ip,
    });
    return this.profile(current.id);
  }

  /**
   * Membre : code de confirmation par e-mail avant de changer son mot de
   * passe ou son adresse (le propriétaire utilise son application).
   */
  async sendActionCode(current: AuthenticatedAdmin, meta: RequestMeta) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
    });
    await this.auth.sendActionCode(admin, meta);
  }

  /**
   * Changement d'e-mail, en deux temps : mot de passe et code 2FA ici, puis
   * clic sur le lien envoyé à la nouvelle adresse. L'ancienne est prévenue.
   */
  async requestEmailChange(
    current: AuthenticatedAdmin,
    dto: ChangeEmailDto,
    meta: RequestMeta,
  ) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
    });
    if (!(await argon2.verify(admin.passwordHash, dto.currentPassword))) {
      throw new UnauthorizedException('Mot de passe actuel incorrect.');
    }
    const newEmail = dto.newEmail.trim().toLowerCase();
    if (newEmail === admin.email) {
      throw new BadRequestException(
        'C’est déjà l’adresse de votre compte.',
      );
    }
    await this.auth.assertSecondFactor(admin, dto.code, meta);
    if (await this.prisma.admin.findUnique({ where: { email: newEmail } })) {
      throw new ConflictException('Cette adresse est déjà utilisée.');
    }

    const token = randomBytes(32).toString('base64url');
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        pendingEmail: newEmail,
        emailTokenHash: hashToken(token),
        emailTokenExpires: new Date(Date.now() + EMAIL_TOKEN_TTL_MS),
      },
    });
    await this.audit.log({
      action: 'admin.email.change_requested',
      adminId: admin.id,
      ipAddress: meta.ipAddress,
    });

    const site = this.config.get('PUBLIC_SITE_URL', { infer: true });
    const link = `${site}/api/auth/email/confirm?token=${token}`;
    await this.mailer.send({
      to: newEmail,
      subject: 'Pariso Tech : confirmez votre nouvelle adresse',
      html: layout(
        'Confirmez votre nouvelle adresse',
        `<p style="margin:0 0 12px">Cette adresse doit devenir celle de votre compte du back office. Le lien est valable une heure.</p>` +
          button('Confirmer cette adresse', link) +
          `<p style="margin:12px 0 0">Vous n’êtes pas à l’origine de cette demande ? Ignorez cet e-mail : rien ne change.</p>`,
      ),
      text: `Confirmez votre nouvelle adresse (lien valable une heure) : ${link}\n\nVous n’êtes pas à l’origine de cette demande ? Ignorez cet e-mail.`,
    });
    await this.mailer
      .send({
        to: admin.email,
        subject: 'Pariso Tech : changement d’adresse demandé',
        html: layout(
          'Changement d’adresse demandé',
          `<p style="margin:0">Un changement d’adresse de votre compte vers <strong>${escapeHtml(newEmail)}</strong> vient d’être demandé. Si ce n’est pas vous, changez tout de suite votre mot de passe depuis votre profil.</p>`,
        ),
        text: `Un changement d’adresse de votre compte vers ${newEmail} vient d’être demandé. Si ce n’est pas vous, changez tout de suite votre mot de passe.`,
      })
      .catch((e: Error) =>
        this.logger.error(`Alerte à l’ancienne adresse non envoyée : ${e.message}`),
      );
    return this.profile(admin.id);
  }

  async cancelEmailChange(current: AuthenticatedAdmin) {
    await this.prisma.admin.update({
      where: { id: current.id },
      data: { pendingEmail: null, emailTokenHash: null, emailTokenExpires: null },
    });
    return this.profile(current.id);
  }

  /**
   * Lien de confirmation : applique la nouvelle adresse et ferme toutes les
   * sessions. Renvoie false si le lien est inconnu, expiré ou déjà utilisé.
   */
  async confirmEmail(token: string, ip?: string | null) {
    if (!token) return false;
    const admin = await this.prisma.admin.findUnique({
      where: { emailTokenHash: hashToken(token) },
    });
    if (
      !admin?.pendingEmail ||
      !admin.emailTokenExpires ||
      admin.emailTokenExpires <= new Date()
    ) {
      return false;
    }
    const taken = await this.prisma.admin.findUnique({
      where: { email: admin.pendingEmail },
    });
    if (taken) return false;
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        email: admin.pendingEmail,
        pendingEmail: null,
        emailTokenHash: null,
        emailTokenExpires: null,
      },
    });
    await this.sessions.revokeAll(admin.id);
    await this.audit.log({
      action: 'admin.email.changed',
      adminId: admin.id,
      ipAddress: ip,
    });
    return true;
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
    await this.auth.assertSecondFactor(admin, dto.code, meta);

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

  /**
   * Nouveaux codes de secours : remplacent les anciens. Renvoyés en clair
   * une seule fois ; seule leur empreinte reste en base.
   */
  async generateRecoveryCodes(
    current: AuthenticatedAdmin,
    dto: GenerateRecoveryCodesDto,
    meta: RequestMeta,
  ) {
    const admin = await this.prisma.admin.findUniqueOrThrow({
      where: { id: current.id },
    });
    if (!(await this.auth.usesTotp(admin))) {
      throw new ForbiddenException(
        'Les codes de secours servent seulement avec l’application d’authentification.',
      );
    }
    if (!(await argon2.verify(admin.passwordHash, dto.currentPassword))) {
      throw new UnauthorizedException('Mot de passe actuel incorrect.');
    }
    await this.auth.assertValidTotp(admin, dto.code, meta);

    const { plain, hashes } = generateRecoveryCodes();
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: { totpRecoveryCodes: hashes },
    });
    await this.audit.log({
      action: 'admin.recovery_codes.generated',
      adminId: admin.id,
      details: { replaced: admin.totpRecoveryCodes.length },
      ipAddress: meta.ipAddress,
    });
    return { codes: plain };
  }
}
