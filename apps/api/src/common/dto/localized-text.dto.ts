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
  @MaxLength(5_000)
  fr: string;

  @ApiPropertyOptional({ example: 'Our services' })
  @IsOptional()
  @IsString()
  @MaxLength(5_000)
  en?: string;
}

/** Texte long bilingue (contenu d'un article, en Markdown). */
export class LocalizedLongTextDto {
  @ApiProperty({ example: '## Titre\n\nContenu en **Markdown**.' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100_000)
  fr: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(100_000)
  en?: string;
}
