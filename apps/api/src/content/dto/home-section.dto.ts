import { ArrayMinSize, ArrayUnique, IsString } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import {
  OptionalLocalizedField,
  VisibleField,
} from '../../common/dto/fields.js';

export class UpdateHomeSectionDto {
  @VisibleField()
  isVisible?: boolean;

  @OptionalLocalizedField()
  title?: LocalizedTextDto;

  @OptionalLocalizedField()
  subtitle?: LocalizedTextDto;
}

export class ReorderHomeSectionsDto {
  /** Toutes les clés des blocs, dans le nouvel ordre. */
  @ArrayMinSize(1)
  @ArrayUnique()
  @IsString({ each: true })
  keys: string[];
}
