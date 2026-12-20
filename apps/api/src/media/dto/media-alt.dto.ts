import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';

export class MediaAltDto {
  /** Description de l'image pour les lecteurs d'écran et Google. */
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  alt: LocalizedTextDto;
}
