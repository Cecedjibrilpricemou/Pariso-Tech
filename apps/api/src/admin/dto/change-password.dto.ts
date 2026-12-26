import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  /** 12 caractères minimum. */
  @IsString()
  @MinLength(12, {
    message: 'Le nouveau mot de passe doit contenir au moins 12 caractères.',
  })
  @MaxLength(128)
  newPassword: string;

  /** Code à 6 chiffres : appli d'authentification (propriétaire) ou e-mail (membre). */
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}
