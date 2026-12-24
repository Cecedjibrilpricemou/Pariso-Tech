import { Controller, Injectable, Module } from '@nestjs/common';
import { ApiTags, PartialType } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import { CollectionService } from '../common/collection/collection.service.js';
import { slugFrom } from '../common/collection/slugged.js';
import { LocalizedTextDto } from '../common/dto/localized-text.dto.js';
import { LocalizedField, SlugField } from '../common/dto/fields.js';
import { RequirePermission } from '../auth/permissions.js';

export class CreateJobOfferDto {
  @SlugField()
  slug?: string;

  @LocalizedField()
  title: LocalizedTextDto;

  @LocalizedField()
  description: LocalizedTextDto;

  /** @example Conakry */
  @IsOptional()
  @IsString()
  @MaxLength(120)
  location?: string | null;

  /** @example CDI, stage, freelance */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  contractType?: string | null;

  /** Offre ouverte aux candidatures (affichée sur la page carrières). */
  @IsOptional()
  @IsBoolean()
  isOpen?: boolean;
}

export class UpdateJobOfferDto extends PartialType(CreateJobOfferDto) {}

/** Offres de la page carrières. */
@Injectable()
export class JobOffersService extends CollectionService<
  CreateJobOfferDto,
  UpdateJobOfferDto
> {
  protected readonly entity = 'job_offer';
  protected override readonly ordered = false;
  protected get delegate() {
    return this.prisma.jobOffer;
  }

  protected override toCreateData(dto: CreateJobOfferDto) {
    return {
      ...dto,
      slug: slugFrom(dto.slug, dto.title.fr),
      publishedAt: new Date(),
    };
  }
}

@ApiTags('Contenu : offres d’emploi')
@RequirePermission('jobs')
@Controller('admin/job-offers')
export class JobOffersController extends AdminCollectionController({
  create: CreateJobOfferDto,
  update: UpdateJobOfferDto,
  reorderable: false,
}) {
  constructor(service: JobOffersService) {
    super(service);
  }
}

@Module({ controllers: [JobOffersController], providers: [JobOffersService] })
export class CareersModule {}
