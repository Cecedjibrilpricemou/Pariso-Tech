import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Admin } from '../generated/prisma/client.js';
import { MailerService } from '../notifications/mailer.service.js';
import { button, escapeHtml, layout } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService, type RequestMeta } from './auth.service.js';
import { SessionsService } from './sessions.service.js';

/** Lien valable 30 minutes. */
export const RESET_TTL_MS = 30 * 60 * 1000;
/** Au plus 3 e-mails par heure pour une même adresse. */
export const MAX_RESETS_PER_HOUR = 3;

const REQUESTED = 'auth.password_reset.requested';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * Mot de passe oublié (lot 34).
 *
 * 1. La personne donne son adresse : si un compte actif existe, un lien part
 *    par e-mail. La réponse est toujours la même : on ne dit jamais quelles
 *    adresses ont un compte.
 * 2. Le lien (30 minutes, une seule fois) ouvre une page du site, hors de
 *    l'adresse secrète du back office.
 * 3. Nouveau mot de passe ; un compte à application d'authentification donne
 *    aussi son code (ou un code de secours) : la boîte mail seule ne suffit pas.
 * 4. Toutes les sessions sont fermées et un e-mail confirme le changement.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  /** Étape 1 : envoie le lien si l'adresse a un compte actif. Ne dit rien d'autre. */
  async request(
    email: string,
    loginPath: string,
    meta: RequestMeta,
  ): Promise<void> {
    const admin = await this.prisma.admin.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    // Invitation pas encore acceptée : il n'y a pas de mot de passe à changer.
    const reason = !admin
      ? 'unknown_email'
      : admin.disabledAt
        ? 'disabled'
        : admin.invitationTokenHash
          ? 'invited'
          : null;
    if (!admin || reason) {
      await this.audit.log({
        action: 'auth.password_reset.ignored',
        adminId: admin?.id ?? null,
        details: { reason },
        ipAddress: meta.ipAddress,
      });
      return;
    }

    const recent = await this.prisma.auditLog.count({
      where: {
        adminId: admin.id,
        action: REQUESTED,
        createdAt: { gte: new Date(Date.now() - 60 * 60 * 1000) },
      },
    });
    if (recent >= MAX_RESETS_PER_HOUR) {
      await this.audit.log({
        action: 'auth.password_reset.limited',
        adminId: admin.id,
        ipAddress: meta.ipAddress,
      });
      return;
    }

    const token = randomBytes(32).toString('base64url');
    // Un nouveau lien remplace le précédent.
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        resetTokenHash: hashToken(token),
        resetTokenExpires: new Date(Date.now() + RESET_TTL_MS),
        resetLoginPath: loginPath,
      },
    });
    await this.audit.log({
      action: REQUESTED,
      adminId: admin.id,
      ipAddress: meta.ipAddress,
    });
    // Sans attendre l'envoi : la réponse prend le même temps, compte ou non.
    void this.sendLink(admin, token).catch((e: Error) =>
      this.logger.error(
        `Lien de mot de passe oublié non envoyé : ${e.message}`,
      ),
    );
  }

  /** Lien encore valable ? Ne change rien (les messageries ouvrent les liens). */
  async info(token: string) {
    const admin = await this.findValid(token);
    if (!admin) return null;
    return { email: admin.email, needsCode: await this.needsCode(admin) };
  }

  /** Étape 3 : nouveau mot de passe. `null` : lien expiré ou déjà utilisé. */
  async reset(
    token: string,
    password: string,
    code: string | undefined,
    meta: RequestMeta,
  ) {
    const admin = await this.findValid(token);
    if (!admin) return null;

    if (await this.needsCode(admin)) {
      if (!code) {
        throw new BadRequestException(
          'Saisissez le code de votre application d’authentification, ou un code de secours.',
        );
      }
      await this.auth.assertTotpOrRecovery(admin, code, meta);
    }
    if (await argon2.verify(admin.passwordHash, password)) {
      throw new BadRequestException(
        "Le nouveau mot de passe doit être différent de l'ancien.",
      );
    }

    // Le lien ne sert qu'une fois, même avec deux envois simultanés.
    const { count } = await this.prisma.admin.updateMany({
      where: { id: admin.id, resetTokenHash: hashToken(token) },
      data: {
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        passwordChangedAt: new Date(),
        resetTokenHash: null,
        resetTokenExpires: null,
        resetLoginPath: null,
        failedLoginCount: 0,
        lockedUntil: null,
      },
    });
    if (count === 0) return null;

    const closed = await this.sessions.revokeAll(admin.id);
    await this.audit.log({
      action: 'auth.password_reset.done',
      adminId: admin.id,
      details: { closedSessions: closed },
      ipAddress: meta.ipAddress,
    });
    void this.sendChanged(admin, meta).catch((e: Error) =>
      this.logger.error(
        `Confirmation de changement non envoyée : ${e.message}`,
      ),
    );
    return { loginPath: admin.resetLoginPath ?? null, email: admin.email };
  }

  /** Le propriétaire, et tout le monde si l'onglet Sécurité l'exige, une fois l'application activée. */
  private async needsCode(admin: Admin) {
    return admin.totpEnabled && (await this.auth.usesTotp(admin));
  }

  private async findValid(token: string) {
    if (!token) return null;
    const admin = await this.prisma.admin.findUnique({
      where: { resetTokenHash: hashToken(token) },
    });
    if (
      !admin ||
      admin.disabledAt ||
      !admin.resetTokenExpires ||
      admin.resetTokenExpires <= new Date()
    ) {
      return null;
    }
    return admin;
  }

  private async sendLink(admin: Admin, token: string) {
    const site = this.config.get('PUBLIC_SITE_URL', { infer: true });
    // Page du site, hors de l'adresse secrète : l'e-mail ne la contient pas.
    const link = `${site}/mot-de-passe?jeton=${token}`;
    await this.mailer.send({
      to: admin.email,
      subject: 'Pariso Tech : choisir un nouveau mot de passe',
      html: layout(
        'Mot de passe oublié',
        `<p style="margin:0 0 12px">Vous avez demandé à changer le mot de passe de votre compte du back office. Choisissez-en un nouveau avec le bouton ci-dessous : le lien est valable 30 minutes et ne sert qu’une fois.</p>` +
          button('Choisir un nouveau mot de passe', link) +
          `<p style="margin:12px 0 0">Vous n’avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne change pas.</p>`,
      ),
      text: `Vous avez demandé à changer le mot de passe de votre compte du back office de Pariso Tech. Choisissez-en un nouveau (lien valable 30 minutes, une seule fois) : ${link}\n\nVous n’avez rien demandé ? Ignorez cet e-mail : votre mot de passe ne change pas.`,
    });
  }

  private async sendChanged(admin: Admin, meta: RequestMeta) {
    const where = meta.ipAddress ? ` (adresse IP ${meta.ipAddress})` : '';
    const text = `Le mot de passe de votre compte du back office vient d’être changé${where}. Toutes vos sessions ont été fermées.`;
    await this.mailer.send({
      to: admin.email,
      subject: 'Pariso Tech : votre mot de passe a été changé',
      html: layout(
        'Mot de passe changé',
        `<p style="margin:0 0 12px">${escapeHtml(text)}</p>` +
          `<p style="margin:0">Si ce n’est pas vous, prévenez tout de suite le propriétaire du back office.</p>`,
      ),
      text: `${text}\n\nSi ce n’est pas vous, prévenez tout de suite le propriétaire du back office.`,
    });
  }
}
