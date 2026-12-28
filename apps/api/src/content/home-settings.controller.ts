import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Put,
  Req,
} from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { assertCan, type Permission, RequirePermission } from '../auth/permissions.js';
import { adminContext } from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import {
  ReorderHomeSectionsDto,
  UpdateHomeSectionDto,
} from './dto/home-section.dto.js';
import { HomeSettingsService } from './home-settings.service.js';

/** Droit demandé pour modifier chaque réglage. */
const SETTING_PERMISSION: Record<string, Permission> = {
  hero: 'home',
  home_images: 'home',
  page_images: 'media',
  brand: 'settings',
  contact: 'settings',
  whatsapp: 'settings',
  socials: 'settings',
  legal: 'settings',
  notifications: 'settings',
};

@ApiTags("Contenu : blocs de l'accueil et réglages")
@Controller('admin')
export class HomeSettingsController {
  constructor(private readonly service: HomeSettingsService) {}

  @RequirePermission('home')
  @Get('home-sections')
  listSections() {
    return this.service.listSections();
  }

  @RequirePermission('home')
  @Put('home-sections/order')
  @HttpCode(HttpStatus.NO_CONTENT)
  async reorderSections(
    @Body() dto: ReorderHomeSectionsDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.service.reorderSections(dto.keys, adminContext(admin, req));
  }

  /** Affiche ou masque un bloc, change son titre. */
  @RequirePermission('home')
  @Patch('home-sections/:key')
  updateSection(
    @Param('key') key: string,
    @Body() dto: UpdateHomeSectionDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.service.updateSection(key, dto, adminContext(admin, req));
  }

  /** Photos de l'accueil choisies dans la médiathèque. */
  @RequirePermission('home')
  @Get('home-images')
  homeImages() {
    return this.service.chosenImages('home_images');
  }

  /** Photos d'en-tête des pages intérieures choisies dans la médiathèque. */
  @RequirePermission('media')
  @Get('page-images')
  pageImages() {
    return this.service.chosenImages('page_images');
  }

  /** Logo du site choisi dans la médiathèque. */
  @RequirePermission('settings')
  @Get('brand')
  brand() {
    return this.service.chosenImages('brand');
  }

  /** Réglages : hero, contact, whatsapp, socials, home_images, page_images, legal. */
  @RequirePermission('home', 'settings')
  @Get('settings')
  getSettings() {
    return this.service.getSettings();
  }

  @Put('settings/:key')
  @ApiBody({
    description:
      'Format selon la clé : hero, contact, whatsapp, socials, home_images, page_images ou legal.',
    schema: { type: 'object' },
  })
  updateSetting(
    @Param('key') key: string,
    @Body() body: unknown,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    // Clé inconnue : le service répond 404 ; sinon le droit de la rubrique.
    const permission = SETTING_PERMISSION[key];
    if (permission) assertCan(admin, permission);
    return this.service.updateSetting(key, body, adminContext(admin, req));
  }
}
