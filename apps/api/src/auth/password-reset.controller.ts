import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiNoContentResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { AntiSpam } from '../common/anti-spam/anti-spam.guard.js';
import { Public } from '../common/decorators/public.decorator.js';
import { requestMeta } from '../common/request-meta.js';
import {
  RequestPasswordResetDto,
  ResetPasswordDto,
} from './dto/password-reset.dto.js';
import { PasswordResetService } from './password-reset.service.js';

const EXPIRED =
  'Ce lien a expiré ou a déjà servi. Faites une nouvelle demande depuis la page de connexion.';

/** Mot de passe oublié : la demande (page de connexion) et le lien de l'e-mail. */
@ApiTags('Connexion')
@Controller('auth/password-reset')
export class PasswordResetController {
  constructor(private readonly resets: PasswordResetService) {}

  /** Envoie un lien si l'adresse a un compte actif. Répond toujours de la même façon. */
  @Public()
  @AntiSpam()
  @Throttle({ default: { limit: 3, ttl: 60 * 60 * 1000 } })
  @Post('request')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description:
      'Demande reçue (un e-mail part seulement si le compte existe).',
  })
  @ApiTooManyRequestsResponse({
    description: 'Trois demandes par heure au plus.',
  })
  async request(@Body() dto: RequestPasswordResetDto, @Req() req: Request) {
    await this.resets.request(dto.email, dto.loginPath, requestMeta(req));
  }

  /** Lien encore valable ? Ne change rien (les messageries ouvrent les liens). */
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get()
  async info(@Query('token') token: string) {
    const info = await this.resets.info(String(token ?? ''));
    if (!info) throw new NotFoundException(EXPIRED);
    return info;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(HttpStatus.OK)
  async reset(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    const result = await this.resets.reset(
      dto.token,
      dto.password,
      dto.code,
      requestMeta(req),
    );
    if (!result) throw new BadRequestException(EXPIRED);
    return result;
  }
}
