import {
  IsEmail,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class UpdateProfileDto {
  /** Nom affiché dans le back office. Vide : retiré. */
  @IsString()
  @MaxLength(80, { message: 'Le nom ne doit pas dépasser 80 caractères.' })
  name: string;
}

export class ChangeEmailDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  newEmail: string;

  @IsString()
  @MaxLength(128)
  currentPassword: string;

  /** Code à 6 chiffres : appli d'authentification (propriétaire) ou e-mail (membre). */
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}
