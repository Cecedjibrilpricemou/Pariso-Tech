import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import {
  CompanyValuesController,
  FaqsController,
  KeyFiguresController,
  ServicesController,
} from './content.controllers.js';
import {
  CompanyValuesService,
  FaqsService,
  KeyFiguresService,
  ServicesService,
} from './content.services.js';
import { HomeSettingsController } from './home-settings.controller.js';
import { HomeSettingsService } from './home-settings.service.js';

/** Contenus de l'accueil : bandeau, chiffres, services, valeurs, FAQ, réglages. */
@Module({
  imports: [MediaModule],
  controllers: [
    HomeSettingsController,
    KeyFiguresController,
    ServicesController,
    CompanyValuesController,
    FaqsController,
  ],
  providers: [
    HomeSettingsService,
    KeyFiguresService,
    ServicesService,
    CompanyValuesService,
    FaqsService,
  ],
})
export class ContentModule {}
