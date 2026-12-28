import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { OwnerOnly, PERMISSIONS } from '../auth/permissions.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { requestMeta } from '../common/request-meta.js';
import { AccountsService } from './accounts.service.js';
import {
  AcceptInvitationDto,
  InviteAdminDto,
  OwnerConfirmDto,
  PermissionsDto,
  SecuritySettingDto,
} from './dto/accounts.dto.js';

/** Comptes du back office : réservé au propriétaire. */
@ApiTags('Comptes administrateurs (propriétaire)')
@OwnerOnly()
@Controller('admin/accounts')
export class AccountsController {
  constructor(private readonly accounts: AccountsService) {}

  @Get()
  list() {
    return this.accounts.list();
  }

  /** Liste des droits qu'on peut cocher. */
  @Get('permissions')
  permissions() {
    return PERMISSIONS;
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  invite(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: InviteAdminDto, @Req() req: Request) {
    return this.accounts.invite(admin, dto, requestMeta(req));
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/invitation')
  resend(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.accounts.resendInvitation(admin, id, requestMeta(req));
  }

  @Patch(':id/permissions')
  updatePermissions(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PermissionsDto,
    @Req() req: Request,
  ) {
    return this.accounts.updatePermissions(admin, id, dto.permissions, requestMeta(req));
  }

  @Post(':id/disable')
  disable(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.accounts.disable(admin, id, requestMeta(req));
  }

  @Post(':id/enable')
  enable(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.accounts.enable(admin, id, requestMeta(req));
  }

  /** Téléphone perdu : nouveau QR code à scanner à la prochaine connexion. */
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post(':id/totp-reset')
  @HttpCode(HttpStatus.OK)
  resetTotp(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: OwnerConfirmDto,
    @Req() req: Request,
  ) {
    return this.accounts.resetTotp(admin, id, dto, requestMeta(req));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@CurrentAdmin() admin: AuthenticatedAdmin, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    await this.accounts.remove(admin, id, requestMeta(req));
  }
}

/** Onglet Sécurité : réservé au propriétaire, invisible pour les autres comptes. */
@ApiTags('Comptes administrateurs (propriétaire)')
@OwnerOnly()
@Controller('admin/security')
export class SecurityController {
  constructor(private readonly accounts: AccountsService) {}

  @Get()
  get() {
    return this.accounts.security();
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Put()
  update(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: SecuritySettingDto, @Req() req: Request) {
    return this.accounts.setRequireTotp(admin, dto, requestMeta(req));
  }
}

/** Page « Choisir votre mot de passe » du site (lien de l'e-mail d'invitation). */
@ApiTags('Comptes administrateurs (propriétaire)')
@Controller('auth/invitation')
export class InvitationController {
  constructor(private readonly accounts: AccountsService) {}

  /** Lien encore valable ? Ne change rien (les messageries ouvrent les liens). */
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Get()
  async info(@Query('token') token: string) {
    const info = await this.accounts.invitationInfo(String(token ?? ''));
    if (!info) throw new NotFoundException('Ce lien a expiré ou a déjà servi. Demandez une nouvelle invitation.');
    return info;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  @HttpCode(HttpStatus.OK)
  async accept(@Body() dto: AcceptInvitationDto, @Req() req: Request) {
    const result = await this.accounts.acceptInvitation(dto.token, dto.password, requestMeta(req).ipAddress);
    if (!result) throw new BadRequestException('Ce lien a expiré ou a déjà servi. Demandez une nouvelle invitation.');
    return result;
  }
}
