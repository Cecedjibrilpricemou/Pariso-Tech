import { Controller, Injectable, Module } from '@nestjs/common';
import { ApiTags, PartialType } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import { CollectionService } from '../common/collection/collection.service.js';
import { MEDIA_SELECT } from '../common/collection/media-include.js';
import { LocalizedTextDto } from '../common/dto/localized-text.dto.js';
import {
  LocalizedField,
  MediaIdField,
  OptionalLocalizedField,
  VisibleField,
} from '../common/dto/fields.js';
import { RequirePermission } from '../auth/permissions.js';

/** Vidéos acceptées : YouTube ou Vimeo (intégrées sans héberger de fichier lourd). */
const VIDEO_URL =
  /^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/|vimeo\.com\/)[\w-]+/;

export class CreateTestimonialDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  authorName: string;

  /** Fonction. @example { "fr": "Directrice", "en": "Director" } */
  @OptionalLocalizedField()
  authorRole?: LocalizedTextDto;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  companyName?: string | null;

  @LocalizedField()
  quote: LocalizedTextDto;

  @MediaIdField()
  photoId?: string | null;

  @MediaIdField()
  companyLogoId?: string | null;

  /** Lien YouTube ou Vimeo. */
  @IsOptional()
  @Matches(VIDEO_URL, { message: 'Vidéo : lien YouTube ou Vimeo en https.' })
  @MaxLength(300)
  videoUrl?: string | null;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateTestimonialDto extends PartialType(CreateTestimonialDto) {}

/** Témoignages choisis par l'administrateur. */
@Injectable()
export class TestimonialsService extends CollectionService<
  CreateTestimonialDto,
  UpdateTestimonialDto
> {
  protected readonly entity = 'testimonial';
  protected override readonly include = {
    photo: MEDIA_SELECT,
    companyLogo: MEDIA_SELECT,
  };
  protected get delegate() {
    return this.prisma.testimonial;
  }
}

@ApiTags('Contenu : témoignages')
@RequirePermission('content')
@Controller('admin/testimonials')
export class TestimonialsController extends AdminCollectionController({
  create: CreateTestimonialDto,
  update: UpdateTestimonialDto,
}) {
  constructor(service: TestimonialsService) {
    super(service);
  }
}

@Module({
  controllers: [TestimonialsController],
  providers: [TestimonialsService],
})
export class TestimonialsModule {}
