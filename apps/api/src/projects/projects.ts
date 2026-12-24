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
import { CreateProjectDto, UpdateProjectDto } from './project.dto.js';
import { RequirePermission } from '../auth/permissions.js';

/** Réalisations. */
@Injectable()
export class ProjectsService extends CollectionService<
  CreateProjectDto,
  UpdateProjectDto
> {
  protected readonly entity = 'project';
  protected override readonly include = {
    cover: MEDIA_SELECT,
    images: GALLERY_INCLUDE,
  };
  protected get delegate() {
    return this.prisma.project;
  }

  protected override toCreateData({ imageIds, ...dto }: CreateProjectDto) {
    return {
      ...dto,
      slug: slugFrom(dto.slug, dto.title.fr),
      images: imageIds && { create: galleryRows(imageIds) },
    };
  }

  protected override toUpdateData({ imageIds, ...dto }: UpdateProjectDto) {
    return {
      ...dto,
      images: imageIds && { deleteMany: {}, create: galleryRows(imageIds) },
    };
  }
}

@ApiTags('Contenu : réalisations')
@RequirePermission('content')
@Controller('admin/projects')
export class ProjectsController extends AdminCollectionController({
  create: CreateProjectDto,
  update: UpdateProjectDto,
}) {
  constructor(service: ProjectsService) {
    super(service);
  }
}

@Module({ controllers: [ProjectsController], providers: [ProjectsService] })
export class ProjectsModule {}
