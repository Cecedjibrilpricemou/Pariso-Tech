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

@ApiTags("Contenu : blocs de l'accueil et réglages")
@Controller('admin')
export class HomeSettingsController {
  constructor(private readonly service: HomeSettingsService) {}

  @Get('home-sections')
  listSections() {
    return this.service.listSections();
  }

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
  @Get('home-images')
  homeImages() {
    return this.service.chosenImages('home_images');
  }

  /** Photos d'en-tête des pages intérieures choisies dans la médiathèque. */
  @Get('page-images')
  pageImages() {
    return this.service.chosenImages('page_images');
  }

  /** Réglages : hero, contact, whatsapp, socials, home_images, page_images, legal. */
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
    return this.service.updateSetting(key, body, adminContext(admin, req));
  }
}
