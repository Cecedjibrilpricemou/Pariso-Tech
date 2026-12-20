import { PartialType } from '@nestjs/swagger';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import { LocalizedField, VisibleField } from '../../common/dto/fields.js';

export class CreateFaqDto {
  @LocalizedField()
  question: LocalizedTextDto;

  @LocalizedField()
  answer: LocalizedTextDto;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateFaqDto extends PartialType(CreateFaqDto) {}
