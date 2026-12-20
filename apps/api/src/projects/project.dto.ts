import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsDate,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LocalizedTextDto } from '../common/dto/localized-text.dto.js';
import {
  LocalizedField,
  MediaIdField,
  OptionalLocalizedField,
  SlugField,
  VisibleField,
} from '../common/dto/fields.js';

export class CreateProjectDto {
  @SlugField()
  slug?: string;

  @LocalizedField()
  title: LocalizedTextDto;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  clientName: string;

  /** Secteur du client. @example { "fr": "Éducation", "en": "Education" } */
  @OptionalLocalizedField()
  sector?: LocalizedTextDto;

  @LocalizedField()
  description: LocalizedTextDto;

  @MediaIdField()
  coverId?: string | null;

  @IsOptional()
  @ArrayMaxSize(30)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  imageIds?: string[];

  /** Date de livraison. @example 2026-06-30 */
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  completedAt?: Date | null;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateProjectDto extends PartialType(CreateProjectDto) {}
