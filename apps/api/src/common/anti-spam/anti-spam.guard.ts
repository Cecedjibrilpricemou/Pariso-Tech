import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { ApiForbiddenResponse, ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';
import { TurnstileService } from './turnstile.service.js';

export const TURNSTILE_HEADER = 'x-turnstile-token';

@Injectable()
export class AntiSpamGuard implements CanActivate {
  constructor(private readonly turnstile: TurnstileService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request>();
    const ok = await this.turnstile.verify(
      req.get(TURNSTILE_HEADER),
      req.ip ?? null,
    );
    if (!ok) {
      throw new ForbiddenException(
        'La vérification anti-robot a échoué. Rechargez la page et réessayez.',
      );
    }
    return true;
  }
}

/** Formulaire public protégé par Turnstile (jeton dans l'en-tête X-Turnstile-Token). */
export const AntiSpam = () =>
  applyDecorators(
    UseGuards(AntiSpamGuard),
    ApiHeader({
      name: TURNSTILE_HEADER,
      required: false,
      description: 'Jeton Cloudflare Turnstile.',
    }),
    ApiForbiddenResponse({ description: 'Vérification anti-robot échouée.' }),
  );
