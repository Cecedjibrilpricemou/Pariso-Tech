import { PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import { LocalizedField, VisibleField } from '../../common/dto/fields.js';

export class CreateKeyFigureDto {
  /** @example 50+ */
  @IsString()
  @IsNotEmpty()
  @MaxLength(20)
  value: string;

  @LocalizedField()
  label: LocalizedTextDto;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateKeyFigureDto extends PartialType(CreateKeyFigureDto) {}
