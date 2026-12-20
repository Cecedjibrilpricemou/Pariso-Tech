import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Champ piège : caché aux visiteurs par le site, mais rempli par les robots.
 * S'il contient quelque chose, le formulaire fait semblant de réussir
 * et rien n'est enregistré.
 */
export class HoneypotDto {
  /** Ne pas remplir (champ caché anti-robots). */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  website?: string;
}

export const isBot = (dto: HoneypotDto) => Boolean(dto.website?.trim());
