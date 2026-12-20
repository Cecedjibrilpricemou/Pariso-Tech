import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsOptional,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { SLUG_PATTERN } from '../slug.js';
import {
  LocalizedLongTextDto,
  LocalizedTextDto,
} from './localized-text.dto.js';

/** Champs réutilisés par les formulaires du back office. */

export const LocalizedField = () =>
  applyDecorators(
    ValidateNested(),
    Type(() => LocalizedTextDto),
  );

export const OptionalLocalizedField = () =>
  applyDecorators(IsOptional(), LocalizedField());

export const LocalizedLongField = () =>
  applyDecorators(
    ValidateNested(),
    Type(() => LocalizedLongTextDto),
  );

export const SlugField = () =>
  applyDecorators(
    IsOptional(),
    Matches(SLUG_PATTERN, {
      message: 'Slug : minuscules, chiffres et tirets uniquement.',
    }),
    MaxLength(80),
  );

export const VisibleField = () => applyDecorators(IsOptional(), IsBoolean());

/** Image choisie dans la médiathèque (null pour la retirer). */
export const MediaIdField = () => applyDecorators(IsOptional(), IsUUID());

export const HttpsUrlField = () =>
  applyDecorators(
    IsOptional(),
    IsUrl({ protocols: ['https', 'http'], require_protocol: true }),
    MaxLength(500),
  );
