import { PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import {
  LocalizedField,
  SlugField,
  VisibleField,
} from '../../common/dto/fields.js';

export class CreateServiceDto {
  /** Généré depuis le titre français s'il est absent. */
  @SlugField()
  slug?: string;

  @LocalizedField()
  title: LocalizedTextDto;

  @LocalizedField()
  description: LocalizedTextDto;

  /** Nom d'icône utilisé par le site. @example code */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateServiceDto extends PartialType(CreateServiceDto) {}
