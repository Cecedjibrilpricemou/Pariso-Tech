import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Texte bilingue, tel qu'il est stocké en base : { fr, en }.
 * Le français est obligatoire, l'anglais optionnel (repli sur le français).
 *
 * Usage dans un DTO :
 *   @ValidateNested() @Type(() => LocalizedTextDto) title: LocalizedTextDto;
 */
export class LocalizedTextDto {
  @ApiProperty({ example: 'Nos services' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20_000)
  fr: string;

  @ApiPropertyOptional({ example: 'Our services' })
  @IsOptional()
  @IsString()
  @MaxLength(20_000)
  en?: string;
}
