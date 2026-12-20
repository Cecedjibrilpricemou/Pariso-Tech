import {
  Body,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Req,
  Type,
  ValidationPipe,
  applyDecorators,
} from '@nestjs/common';
import { ApiBody, ApiNoContentResponse } from '@nestjs/swagger';
import type { Request } from 'express';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../decorators/current-admin.decorator.js';
import { ReorderDto } from '../dto/reorder.dto.js';
import { adminContext } from './admin-context.js';
import type { CollectionService } from './collection.service.js';

interface Options {
  create: Type<object>;
  update: Type<object>;
  /** Ordre manuel (glisser-déposer). Faux pour les contenus datés. */
  reorderable?: boolean;
}

const validateAs = (type: Type<object>) =>
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    expectedType: type,
  });

const noop: MethodDecorator = () => undefined;

/**
 * Routes d'administration communes à un type de contenu :
 *   GET    /            liste complète (masqués compris)
 *   PUT    /order       nouvel ordre d'affichage
 *   GET    /:id         fiche
 *   POST   /            création
 *   PATCH  /:id         modification (isVisible: false pour masquer)
 *   DELETE /:id         suppression
 * La classe fille porte @Controller et fournit le service.
 */
export function AdminCollectionController(options: Options) {
  const ReorderRoute =
    options.reorderable === false
      ? noop
      : applyDecorators(
          Put('order'),
          HttpCode(HttpStatus.NO_CONTENT),
          ApiNoContentResponse(),
        );

  abstract class AdminCollectionControllerBase {
    constructor(readonly service: CollectionService<object, object>) {}

    @Get()
    list() {
      return this.service.list();
    }

    @ReorderRoute
    async reorder(
      @Body() dto: ReorderDto,
      @CurrentAdmin() admin: AuthenticatedAdmin,
      @Req() req: Request,
    ) {
      await this.service.reorder(dto.ids, adminContext(admin, req));
    }

    @Get(':id')
    findOne(@Param('id', ParseUUIDPipe) id: string) {
      return this.service.findOne(id);
    }

    @Post()
    @ApiBody({ type: options.create })
    create(
      @Body(validateAs(options.create)) dto: object,
      @CurrentAdmin() admin: AuthenticatedAdmin,
      @Req() req: Request,
    ) {
      return this.service.create(dto, adminContext(admin, req));
    }

    @Patch(':id')
    @ApiBody({ type: options.update })
    update(
      @Param('id', ParseUUIDPipe) id: string,
      @Body(validateAs(options.update)) dto: object,
      @CurrentAdmin() admin: AuthenticatedAdmin,
      @Req() req: Request,
    ) {
      return this.service.update(id, dto, adminContext(admin, req));
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiNoContentResponse()
    async remove(
      @Param('id', ParseUUIDPipe) id: string,
      @CurrentAdmin() admin: AuthenticatedAdmin,
      @Req() req: Request,
    ) {
      await this.service.remove(id, adminContext(admin, req));
    }
  }

  return AdminCollectionControllerBase;
}
