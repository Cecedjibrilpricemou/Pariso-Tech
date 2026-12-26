import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Admin } from '../generated/prisma/client.js';
import { MailerService } from '../notifications/mailer.service.js';
import { escapeHtml, layout } from '../notifications/templates.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  EMAIL_CODE_MAX_ATTEMPTS,
  EMAIL_CODE_MAX_SENDS,
  EMAIL_CODE_RESEND_MS,
  EMAIL_CODE_TTL_MS,
  EMAIL_CODE_WINDOW_MS,
} from './auth.constants.js';

/** « login » : connexion ; « action » : changement de mot de passe, d'e-mail. */
export type EmailCodePurpose = 'login' | 'action';

/** Résultat d'une vérification ; seul « ok » laisse passer. */
export type EmailCodeCheck = 'ok' | 'wrong' | 'expired' | 'too_many';

export const RESEND_TOO_SOON =
  'Patientez une minute avant de demander un nouveau code.';
export const TOO_MANY_SENDS =
  'Trop de codes demandés. Réessayez dans un quart d’heure.';

/** Le code de l'e-mail en cours, effacé (usage unique). */
const CLEARED = {
  emailCodeHash: null,
  emailCodePurpose: null,
  emailCodeExpires: null,
  emailCodeAttempts: 0,
} as const;

/**
 * Codes à 6 chiffres envoyés par e-mail aux membres du back office (le
 * propriétaire garde l'application d'authentification).
 *
 *  - valable 10 minutes, 5 essais au plus, un seul usage ;
 *  - seule une empreinte HMAC est en base (clé du serveur) : une copie de la
 *    base ne suffit pas à retrouver le code ;
 *  - chaque essai est réservé en base avant la comparaison : des requêtes
 *    simultanées ne peuvent pas dépasser les 5 essais ;
 *  - un envoi au plus par minute, 5 au plus par quart d'heure.
 */
@Injectable()
export class EmailCodeService {
  private readonly key: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly mailer: MailerService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.key = config.get('JWT_SECRET', { infer: true });
  }

  private hash(adminId: string, purpose: EmailCodePurpose, code: string) {
    return createHmac('sha256', this.key)
      .update(`pariso-email-code:${adminId}:${purpose}:${code}`)
      .digest('hex');
  }

  /**
   * Envoie un nouveau code (l'ancien ne marche plus).
   * Avec `reuseRecent` (étape du mot de passe) : un code encore valable,
   * envoyé il y a moins d'une minute ou alors que la limite d'envois est
   * atteinte, est gardé (pas de nouvel e-mail) ; sinon un nouveau code part,
   * dans la limite de 5 par quart d'heure. Sans `reuseRecent` (bouton
   * « Renvoyer le code »), il faut attendre une minute entre deux envois.
   */
  async send(
    admin: Admin,
    purpose: EmailCodePurpose,
    { reuseRecent = false }: { reuseRecent?: boolean } = {},
  ) {
    const now = Date.now();
    const stillValid =
      admin.emailCodeHash !== null &&
      admin.emailCodePurpose === purpose &&
      admin.emailCodeExpires !== null &&
      admin.emailCodeExpires.getTime() > now &&
      admin.emailCodeAttempts < EMAIL_CODE_MAX_ATTEMPTS;

    const tooSoon =
      admin.emailCodeSentAt !== null &&
      now - admin.emailCodeSentAt.getTime() < EMAIL_CODE_RESEND_MS;
    const windowOpen =
      admin.emailCodeWindowStart !== null &&
      now - admin.emailCodeWindowStart.getTime() < EMAIL_CODE_WINDOW_MS;
    const tooMany = windowOpen && admin.emailCodeSendCount >= EMAIL_CODE_MAX_SENDS;

    if (reuseRecent && stillValid && (tooSoon || tooMany)) return;
    if (tooMany) {
      throw new HttpException(TOO_MANY_SENDS, HttpStatus.TOO_MANY_REQUESTS);
    }
    if (tooSoon && !reuseRecent) {
      throw new HttpException(RESEND_TOO_SOON, HttpStatus.TOO_MANY_REQUESTS);
    }

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    // Écriture conditionnelle : si un autre envoi vient de passer (même
    // date d'envoi lue plus haut), celui-ci est refusé.
    const { count } = await this.prisma.admin.updateMany({
      where: { id: admin.id, emailCodeSentAt: admin.emailCodeSentAt },
      data: {
        emailCodeHash: this.hash(admin.id, purpose, code),
        emailCodePurpose: purpose,
        emailCodeExpires: new Date(now + EMAIL_CODE_TTL_MS),
        emailCodeAttempts: 0,
        emailCodeSentAt: new Date(now),
        emailCodeSendCount: windowOpen ? admin.emailCodeSendCount + 1 : 1,
        emailCodeWindowStart: windowOpen ? admin.emailCodeWindowStart : new Date(now),
      },
    });
    if (count === 0) {
      if (reuseRecent) return;
      throw new HttpException(RESEND_TOO_SOON, HttpStatus.TOO_MANY_REQUESTS);
    }

    await this.mailer.send(this.mail(admin.email, purpose, code));
  }

  /**
   * Vérifie un code. Un code accepté est effacé tout de suite ; après le
   * 5e essai raté, il est effacé aussi.
   */
  async verify(
    adminId: string,
    purpose: EmailCodePurpose,
    code: string,
  ): Promise<EmailCodeCheck> {
    // 1. Réserver un essai (atomique : la condition est relue sous verrou).
    const reserved = await this.prisma.admin.updateMany({
      where: {
        id: adminId,
        emailCodePurpose: purpose,
        emailCodeHash: { not: null },
        emailCodeExpires: { gt: new Date() },
        emailCodeAttempts: { lt: EMAIL_CODE_MAX_ATTEMPTS },
      },
      data: { emailCodeAttempts: { increment: 1 } },
    });
    const row = await this.prisma.admin.findUnique({
      where: { id: adminId },
      select: { emailCodeHash: true, emailCodeAttempts: true },
    });
    if (reserved.count === 0 || !row?.emailCodeHash) {
      return row?.emailCodeHash &&
        row.emailCodeAttempts >= EMAIL_CODE_MAX_ATTEMPTS
        ? 'too_many'
        : 'expired';
    }

    // 2. Comparer à temps constant.
    const expected = Buffer.from(row.emailCodeHash, 'hex');
    const given = Buffer.from(this.hash(adminId, purpose, code), 'hex');
    const match =
      expected.length === given.length && timingSafeEqual(expected, given);

    if (!match) {
      if (row.emailCodeAttempts >= EMAIL_CODE_MAX_ATTEMPTS) {
        await this.prisma.admin.updateMany({
          where: { id: adminId, emailCodeHash: row.emailCodeHash },
          data: CLEARED,
        });
        return 'too_many';
      }
      return 'wrong';
    }

    // 3. Consommer : une seule requête peut effacer ce code précis.
    const consumed = await this.prisma.admin.updateMany({
      where: { id: adminId, emailCodeHash: row.emailCodeHash },
      data: CLEARED,
    });
    return consumed.count === 1 ? 'ok' : 'expired';
  }

  private mail(to: string, purpose: EmailCodePurpose, code: string) {
    const minutes = EMAIL_CODE_TTL_MS / 60_000;
    const what =
      purpose === 'login'
        ? 'pour vous connecter au back office de Pariso Tech'
        : 'pour confirmer la modification de votre compte du back office';
    const subject =
      purpose === 'login'
        ? 'Pariso Tech : votre code de connexion'
        : 'Pariso Tech : votre code de confirmation';
    const warning =
      'Vous n’avez rien demandé ? Ne communiquez ce code à personne et changez votre mot de passe depuis votre profil.';
    return {
      to,
      subject,
      html: layout(
        'Votre code à 6 chiffres',
        `<p style="margin:0 0 12px">Voici votre code ${escapeHtml(what)}. Il est valable ${minutes} minutes et ne sert qu’une fois.</p>` +
          `<p style="margin:16px 0;font-size:32px;font-weight:700;letter-spacing:8px;color:#0b1d3a">${escapeHtml(code)}</p>` +
          `<p style="margin:0">${escapeHtml(warning)}</p>`,
      ),
      text: `Votre code ${what} : ${code}\n\nIl est valable ${minutes} minutes et ne sert qu’une fois.\n\n${warning}`,
    };
  }
}
