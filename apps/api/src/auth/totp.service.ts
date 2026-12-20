import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';
import { SecretBox } from '../common/crypto/secret-box.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { TOTP_ISSUER } from './auth.constants.js';

/**
 * Codes à 6 chiffres des applis d'authentification (Google Authenticator,
 * Microsoft Authenticator…). La clé est chiffrée avant d'aller en base.
 */
@Injectable()
export class TotpService {
  private readonly box: SecretBox;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.box = new SecretBox(
      config.get('TOTP_ENCRYPTION_KEY', { infer: true }),
    );
  }

  /** Nouvelle clé : en clair pour l'affichage, chiffrée pour la base. */
  createSecret() {
    const secret = generateSecret();
    return { secret, encrypted: this.box.encrypt(secret) };
  }

  /** Lien et QR code à scanner dans l'appli d'authentification. */
  async buildSetup(email: string, secret: string) {
    const otpauthUrl = generateURI({
      issuer: TOTP_ISSUER,
      label: email,
      secret,
    });
    const qrCode = await QRCode.toDataURL(otpauthUrl, {
      margin: 1,
      width: 240,
    });
    return { otpauthUrl, qrCode, secret };
  }

  /**
   * Vérifie un code. Tolère 30 s de décalage d'horloge.
   * Renvoie le pas de temps utilisé (à mémoriser pour qu'un code ne serve
   * qu'une fois), ou null si le code est faux ou déjà utilisé.
   */
  async verify(
    encryptedSecret: string,
    code: string,
    lastUsedStep?: number | null,
  ) {
    const result = await verify({
      secret: this.box.decrypt(encryptedSecret),
      token: code,
      epochTolerance: 30,
      afterTimeStep: lastUsedStep ?? undefined,
    });
    if (!result.valid) return null;
    // Résultat TOTP : timeStep est fourni ; sinon on le recalcule (pas de 30 s).
    return 'timeStep' in result && typeof result.timeStep === 'number'
      ? result.timeStep
      : Math.floor(Date.now() / 30_000) + result.delta;
  }
}
