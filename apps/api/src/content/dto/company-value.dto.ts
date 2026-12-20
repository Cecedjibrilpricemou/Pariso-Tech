import { PartialType } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import { LocalizedField, VisibleField } from '../../common/dto/fields.js';

export class CreateCompanyValueDto {
  @LocalizedField()
  title: LocalizedTextDto;

  @LocalizedField()
  description: LocalizedTextDto;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  icon?: string;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdateCompanyValueDto extends PartialType(CreateCompanyValueDto) {}
