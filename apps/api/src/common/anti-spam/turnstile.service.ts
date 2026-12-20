import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { EnvironmentVariables } from '../../config/env.validation.js';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Vérifie le jeton Cloudflare Turnstile envoyé par le formulaire
 * (case « Je ne suis pas un robot », souvent invisible).
 */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly secret: string | undefined;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.secret = config.get('TURNSTILE_SECRET', { infer: true }) || undefined;
  }

  get enabled() {
    return Boolean(this.secret);
  }

  async verify(token: string | undefined, ip: string | null): Promise<boolean> {
    if (!this.secret) return true; // développement et tests
    if (!token) return false;

    const body = new URLSearchParams({ secret: this.secret, response: token });
    if (ip) body.set('remoteip', ip);
    try {
      const res = await fetch(VERIFY_URL, {
        method: 'POST',
        body,
        signal: AbortSignal.timeout(5_000),
      });
      const data = (await res.json()) as {
        success?: boolean;
        'error-codes'?: string[];
      };
      if (!data.success) {
        this.logger.warn(
          `Turnstile refusé : ${(data['error-codes'] ?? []).join(', ')}`,
        );
      }
      return data.success === true;
    } catch (error) {
      // Cloudflare injoignable : on laisse passer plutôt que perdre une vraie
      // demande ; la limite par IP et le champ piège restent actifs.
      this.logger.error(
        `Turnstile injoignable, contrôle ignoré : ${(error as Error).message}`,
      );
      return true;
    }
  }
}
