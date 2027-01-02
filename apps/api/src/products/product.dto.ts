import { PartialType } from '@nestjs/swagger';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { LocalizedTextDto } from '../common/dto/localized-text.dto.js';
import {
  HttpsUrlField,
  LocalizedField,
  MediaIdField,
  SlugField,
  VisibleField,
} from '../common/dto/fields.js';
import { ProductKind } from '../generated/prisma/enums.js';

export class CreateProductDto {
  /** Adresse de la fiche : /applications/<slug>. Générée depuis le nom si absente. */
  @SlugField()
  slug?: string;

  @IsEnum(ProductKind)
  kind: ProductKind;

  /** @example Afrika School */
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  /** Phrase courte sous le nom. */
  @LocalizedField()
  tagline: LocalizedTextDto;

  @LocalizedField()
  description: LocalizedTextDto;

  @MediaIdField()
  logoId?: string | null;

  @MediaIdField()
  mobilePreviewId?: string | null;

  @HttpsUrlField()
  websiteUrl?: string | null;

  /** Captures d'écran, dans l'ordre d'affichage. */
  @IsOptional()
  @ArrayMaxSize(20)
  @ArrayUnique()
  @IsUUID('all', { each: true })
  screenshotIds?: string[];

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}
