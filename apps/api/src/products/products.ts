import { Controller, Injectable, Module } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import { CollectionService } from '../common/collection/collection.service.js';
import {
  GALLERY_INCLUDE,
  MEDIA_SELECT,
  galleryRows,
} from '../common/collection/media-include.js';
import { slugFrom } from '../common/collection/slugged.js';
import { CreateProductDto, UpdateProductDto } from './product.dto.js';
import { RequirePermission } from '../auth/permissions.js';

/** Plateformes et applications, chacune avec sa fiche. */
@Injectable()
export class ProductsService extends CollectionService<
  CreateProductDto,
  UpdateProductDto
> {
  protected readonly entity = 'product';
  protected override readonly include = {
    logo: MEDIA_SELECT,
    mobilePreview: MEDIA_SELECT,
    screenshots: GALLERY_INCLUDE,
  };
  protected get delegate() {
    return this.prisma.product;
  }

  protected override toCreateData({ screenshotIds, ...dto }: CreateProductDto) {
    return {
      ...dto,
      slug: slugFrom(dto.slug, dto.name),
      screenshots: screenshotIds && { create: galleryRows(screenshotIds) },
    };
  }

  protected override toUpdateData({ screenshotIds, ...dto }: UpdateProductDto) {
    return {
      ...dto,
      // Liste fournie : elle remplace les captures existantes.
      screenshots: screenshotIds && {
        deleteMany: {},
        create: galleryRows(screenshotIds),
      },
    };
  }
}

@ApiTags('Contenu : plateformes et applications')
@RequirePermission('content')
@Controller('admin/products')
export class ProductsController extends AdminCollectionController({
  create: CreateProductDto,
  update: UpdateProductDto,
}) {
  constructor(service: ProductsService) {
    super(service);
  }
}

@Module({ controllers: [ProductsController], providers: [ProductsService] })
export class ProductsModule {}
