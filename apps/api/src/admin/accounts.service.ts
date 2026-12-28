import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service.js';
import { SECURITY_SETTING } from '../auth/auth.constants.js';
import { AuthService, type RequestMeta } from '../auth/auth.service.js';
import { SessionsService } from '../auth/sessions.service.js';
import type { AuthenticatedAdmin } from '../common/decorators/current-admin.decorator.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Admin } from '../generated/prisma/client.js';
import { MailerService } from '../notifications/mailer.service.js';
import { button, escapeHtml, layout } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { avatarUrl } from './admin.service.js';
import type { InviteAdminDto, OwnerConfirmDto, SecuritySettingDto } from './dto/accounts.dto.js';

/** Lien d'invitation valable 48 heures. */
const INVITATION_TTL_MS = 48 * 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

export type AccountStatus = 'ACTIVE' | 'INVITED' | 'DISABLED';

function statusOf(admin: Pick<Admin, 'disabledAt' | 'invitationTokenHash'>): AccountStatus {
  if (admin.disabledAt) return 'DISABLED';
  if (admin.invitationTokenHash) return 'INVITED';
  return 'ACTIVE';
}

/**
 * Comptes du back office, gérés par le propriétaire seul : inviter, changer
 * les droits, bloquer, débloquer, supprimer. Chaque action va au journal.
 */
@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    private readonly mailer: MailerService,
    private readonly config: ConfigService<EnvironmentVariables, true>,
  ) {}

  async list() {
    const admins = await this.prisma.admin.findMany({
      orderBy: [{ role: 'asc' }, { createdAt: 'asc' }],
    });
    return admins.map((a) => this.view(a));
  }

  private view(a: Admin) {
    return {
      id: a.id,
      email: a.email,
      name: a.name,
      avatarUrl: avatarUrl(a.avatarFile),
      role: a.role,
      permissions: a.role === 'OWNER' ? [] : a.permissions,
      status: statusOf(a),
      totpEnabled: a.totpEnabled,
      lastLoginAt: a.lastLoginAt,
      invitationExpires: a.invitationTokenHash ? a.invitationExpires : null,
      createdAt: a.createdAt,
    };
  }

  /** Mot de passe et code du propriétaire, pour les actions sensibles. */
  private async confirmOwner(current: AuthenticatedAdmin, password: string, code: string, meta: RequestMeta) {
    const owner = await this.prisma.admin.findUniqueOrThrow({ where: { id: current.id } });
    if (!(await argon2.verify(owner.passwordHash, password))) {
      throw new UnauthorizedException('Mot de passe actuel incorrect.');
    }
    await this.auth.assertValidTotp(owner, code, meta);
    return owner;
  }

  /** Un membre existant (jamais le propriétaire, jamais soi-même). */
  private async member(current: AuthenticatedAdmin, id: string) {
    const admin = await this.prisma.admin.findUnique({ where: { id } });
    if (!admin) throw new NotFoundException('Compte introuvable.');
    if (admin.id === current.id) {
      throw new BadRequestException('Vous ne pouvez pas modifier votre propre compte ici : passez par Mon profil.');
    }
    if (admin.role === 'OWNER') {
      throw new ForbiddenException('Le compte du propriétaire ne peut pas être modifié.');
    }
    return admin;
  }

  /** Onglet Sécurité : l'application d'authentification est-elle exigée pour tous ? */
  async security() {
    return { requireTotp: await this.auth.requireTotp() };
  }

  /**
   * Active ou retire l'application d'authentification pour tous les membres.
   * Les sessions ouvertes restent ouvertes ; le changement vaut à la
   * prochaine connexion (QR code à scanner pour qui ne l'a pas encore).
   */
  async setRequireTotp(current: AuthenticatedAdmin, dto: SecuritySettingDto, meta: RequestMeta) {
    await this.confirmOwner(current, dto.currentPassword, dto.code, meta);
    const value = { requireTotp: dto.requireTotp };
    await this.prisma.setting.upsert({
      where: { key: SECURITY_SETTING },
      update: { value },
      create: { key: SECURITY_SETTING, value },
    });
    await this.audit.log({
      action: dto.requireTotp ? 'security.require_totp.enabled' : 'security.require_totp.disabled',
      adminId: current.id,
      entity: 'setting',
      entityId: SECURITY_SETTING,
      ipAddress: meta.ipAddress,
    });
    return value;
  }

  /**
   * Téléphone perdu : l'application du membre est oubliée, il scanne un
   * nouveau QR code à sa prochaine connexion. Ses appareils sont déconnectés.
   */
  async resetTotp(current: AuthenticatedAdmin, id: string, dto: OwnerConfirmDto, meta: RequestMeta) {
    const admin = await this.member(current, id);
    await this.confirmOwner(current, dto.currentPassword, dto.code, meta);
    const updated = await this.prisma.admin.update({
      where: { id },
      data: { totpEnabled: false, totpSecret: null, totpLastUsedStep: null, totpRecoveryCodes: [] },
    });
    await this.sessions.revokeAll(id);
    await this.audit.log({
      action: 'admin.account.totp_reset',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email },
      ipAddress: meta.ipAddress,
    });
    return this.view(updated);
  }

  async invite(current: AuthenticatedAdmin, dto: InviteAdminDto, meta: RequestMeta) {
    const owner = await this.confirmOwner(current, dto.currentPassword, dto.code, meta);
    const email = dto.email.trim().toLowerCase();
    if (await this.prisma.admin.findUnique({ where: { email } })) {
      throw new ConflictException('Cette adresse a déjà un compte.');
    }
    const token = randomBytes(32).toString('base64url');
    const admin = await this.prisma.admin.create({
      data: {
        email,
        name: dto.name?.trim() || null,
        role: 'MEMBER',
        permissions: dto.permissions,
        // Mot de passe impossible à deviner : la personne choisit le sien.
        passwordHash: await argon2.hash(randomBytes(32).toString('base64url')),
        invitationTokenHash: hashToken(token),
        invitationExpires: new Date(Date.now() + INVITATION_TTL_MS),
        invitationLoginPath: dto.loginPath,
      },
    });
    await this.audit.log({
      action: 'admin.account.invited',
      adminId: current.id,
      entity: 'admin',
      entityId: admin.id,
      details: { email, permissions: dto.permissions },
      ipAddress: meta.ipAddress,
    });
    await this.sendInvitation(admin, owner, token);
    return this.view(admin);
  }

  async resendInvitation(current: AuthenticatedAdmin, id: string, meta: RequestMeta) {
    const admin = await this.member(current, id);
    if (!admin.invitationTokenHash) {
      throw new BadRequestException('Ce compte a déjà accepté son invitation.');
    }
    const token = randomBytes(32).toString('base64url');
    const updated = await this.prisma.admin.update({
      where: { id },
      data: {
        invitationTokenHash: hashToken(token),
        invitationExpires: new Date(Date.now() + INVITATION_TTL_MS),
      },
    });
    const owner = await this.prisma.admin.findUniqueOrThrow({ where: { id: current.id } });
    await this.audit.log({
      action: 'admin.account.invitation_resent',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email },
      ipAddress: meta.ipAddress,
    });
    await this.sendInvitation(updated, owner, token);
    return this.view(updated);
  }

  async updatePermissions(current: AuthenticatedAdmin, id: string, permissions: string[], meta: RequestMeta) {
    const admin = await this.member(current, id);
    const updated = await this.prisma.admin.update({ where: { id }, data: { permissions } });
    await this.audit.log({
      action: 'admin.account.permissions_updated',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email, before: admin.permissions, after: permissions },
      ipAddress: meta.ipAddress,
    });
    return this.view(updated);
  }

  async disable(current: AuthenticatedAdmin, id: string, meta: RequestMeta) {
    const admin = await this.member(current, id);
    const updated = await this.prisma.admin.update({ where: { id }, data: { disabledAt: new Date() } });
    // Déconnecté de tous ses appareils tout de suite.
    await this.sessions.revokeAll(id);
    await this.audit.log({
      action: 'admin.account.disabled',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email },
      ipAddress: meta.ipAddress,
    });
    return this.view(updated);
  }

  async enable(current: AuthenticatedAdmin, id: string, meta: RequestMeta) {
    const admin = await this.member(current, id);
    const updated = await this.prisma.admin.update({
      where: { id },
      data: { disabledAt: null, failedLoginCount: 0, lockedUntil: null },
    });
    await this.audit.log({
      action: 'admin.account.enabled',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email },
      ipAddress: meta.ipAddress,
    });
    return this.view(updated);
  }

  /** Supprime le compte (ou annule une invitation). Le journal garde l'adresse. */
  async remove(current: AuthenticatedAdmin, id: string, meta: RequestMeta) {
    const admin = await this.member(current, id);
    await this.prisma.admin.delete({ where: { id } });
    await this.audit.log({
      action: admin.invitationTokenHash ? 'admin.account.invitation_cancelled' : 'admin.account.deleted',
      adminId: current.id,
      entity: 'admin',
      entityId: id,
      details: { email: admin.email, name: admin.name },
      ipAddress: meta.ipAddress,
    });
  }

  /** Lien encore valable ? Pour la page « Choisir votre mot de passe ». */
  async invitationInfo(token: string) {
    const admin = await this.findInvitation(token);
    return admin ? { email: admin.email, name: admin.name } : null;
  }

  async acceptInvitation(token: string, password: string, ip: string | null) {
    const admin = await this.findInvitation(token);
    if (!admin) return null;
    await this.prisma.admin.update({
      where: { id: admin.id },
      data: {
        passwordHash: await argon2.hash(password, { type: argon2.argon2id }),
        passwordChangedAt: new Date(),
        invitationTokenHash: null,
        invitationExpires: null,
        invitationLoginPath: null,
      },
    });
    await this.audit.log({
      action: 'admin.account.invitation_accepted',
      adminId: admin.id,
      entity: 'admin',
      entityId: admin.id,
      ipAddress: ip,
    });
    return { loginPath: admin.invitationLoginPath ?? null, email: admin.email };
  }

  private async findInvitation(token: string) {
    if (!token) return null;
    const admin = await this.prisma.admin.findUnique({
      where: { invitationTokenHash: hashToken(token) },
    });
    if (!admin || admin.disabledAt || !admin.invitationExpires || admin.invitationExpires <= new Date()) {
      return null;
    }
    return admin;
  }

  private async sendInvitation(admin: Admin, owner: Admin, token: string) {
    const site = this.config.get('PUBLIC_SITE_URL', { infer: true });
    // Page du site, hors de l'adresse secrète : l'e-mail ne la contient pas.
    const link = `${site}/invitation?jeton=${token}`;
    const from = owner.name?.trim() || owner.email;
    await this.mailer.send({
      to: admin.email,
      subject: 'Pariso Tech : invitation au back office',
      html: layout(
        'Vous êtes invité au back office',
        `<p style="margin:0 0 12px">${escapeHtml(from)} vous invite à gérer le site Pariso Tech. Choisissez votre mot de passe avec le bouton ci-dessous : le lien est valable 48 heures.</p>` +
          button('Choisir mon mot de passe', link) +
          `<p style="margin:12px 0 0">Ensuite, à chaque connexion, vous recevrez par e-mail un code à 6 chiffres, valable 10 minutes. Aucune application à installer.</p>` +
          `<p style="margin:12px 0 0">Vous ne vous attendiez pas à cette invitation ? Ignorez cet e-mail.</p>`,
      ),
      text: `${from} vous invite au back office de Pariso Tech. Choisissez votre mot de passe (lien valable 48 heures) : ${link}\n\nEnsuite, à chaque connexion, vous recevrez par e-mail un code à 6 chiffres, valable 10 minutes.\n\nVous ne vous attendiez pas à cette invitation ? Ignorez cet e-mail.`,
    });
  }
}
