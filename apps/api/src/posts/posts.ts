import { Controller, Injectable, Module } from '@nestjs/common';
import { ApiTags, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsEnum, IsOptional } from 'class-validator';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import { CollectionService } from '../common/collection/collection.service.js';
import { MEDIA_SELECT } from '../common/collection/media-include.js';
import { slugFrom } from '../common/collection/slugged.js';
import {
  LocalizedLongTextDto,
  LocalizedTextDto,
} from '../common/dto/localized-text.dto.js';
import {
  LocalizedField,
  LocalizedLongField,
  MediaIdField,
  OptionalLocalizedField,
  SlugField,
} from '../common/dto/fields.js';
import { PostStatus } from '../generated/prisma/enums.js';
import { RequirePermission } from '../auth/permissions.js';

export class CreatePostDto {
  /** Adresse de l'article : /actualites/<slug>. Générée depuis le titre si absente. */
  @SlugField()
  slug?: string;

  @LocalizedField()
  title: LocalizedTextDto;

  /** Résumé affiché dans les listes et pour Google. */
  @OptionalLocalizedField()
  excerpt?: LocalizedTextDto;

  /** Contenu en Markdown. */
  @LocalizedLongField()
  content: LocalizedLongTextDto;

  @MediaIdField()
  coverId?: string | null;

  /** DRAFT (brouillon, invisible) ou PUBLISHED. */
  @IsOptional()
  @IsEnum(PostStatus)
  status?: PostStatus;

  /** Date de publication affichée. Par défaut : le moment de la publication. */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  publishedAt?: Date | null;
}

export class UpdatePostDto extends PartialType(CreatePostDto) {}

/** Actualités : triées par date, publiées ou en brouillon. */
@Injectable()
export class PostsService extends CollectionService<
  CreatePostDto,
  UpdatePostDto
> {
  protected readonly entity = 'post';
  protected override readonly ordered = false;
  protected override readonly include = { cover: MEDIA_SELECT };
  protected get delegate() {
    return this.prisma.post;
  }

  protected override toCreateData(dto: CreatePostDto) {
    return {
      ...dto,
      slug: slugFrom(dto.slug, dto.title.fr),
      publishedAt:
        dto.status === PostStatus.PUBLISHED
          ? (dto.publishedAt ?? new Date())
          : dto.publishedAt,
    };
  }

  /** À la première publication, la date de publication est fixée à maintenant. */
  protected override async toUpdateData(dto: UpdatePostDto, id: string) {
    if (dto.status === PostStatus.PUBLISHED && dto.publishedAt === undefined) {
      const current = await this.prisma.post.findUnique({
        where: { id },
        select: { publishedAt: true },
      });
      if (current && !current.publishedAt)
        return { ...dto, publishedAt: new Date() };
    }
    return { ...dto };
  }
}

@ApiTags('Contenu : actualités')
@RequirePermission('posts')
@Controller('admin/posts')
export class PostsController extends AdminCollectionController({
  create: CreatePostDto,
  update: UpdatePostDto,
  reorderable: false,
}) {
  constructor(service: PostsService) {
    super(service);
  }
}

@Module({ controllers: [PostsController], providers: [PostsService] })
export class PostsModule {}
