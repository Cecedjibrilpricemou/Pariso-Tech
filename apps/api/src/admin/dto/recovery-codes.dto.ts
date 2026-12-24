import { IsString, Matches, MaxLength } from 'class-validator';

export class GenerateRecoveryCodesDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  /** Code à 6 chiffres de l'appli d'authentification. */
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}
