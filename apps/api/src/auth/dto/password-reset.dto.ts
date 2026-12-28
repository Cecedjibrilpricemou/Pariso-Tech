import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RequestPasswordResetDto {
  /** @example awa@pariso.tech */
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email: string;

  /**
   * Adresse de la page de connexion (« /<adresse secrète>/connexion »),
   * rendue seulement après le changement, jamais mise dans l'e-mail.
   */
  @Matches(/^\/[A-Za-z0-9_-]{1,64}\/connexion$/, {
    message: 'Adresse de connexion invalide.',
  })
  loginPath: string;
}

export class ResetPasswordDto {
  @IsString()
  @MaxLength(100)
  token: string;

  @IsString()
  @MinLength(12, {
    message: 'Le mot de passe doit contenir au moins 12 caractères.',
  })
  @MaxLength(128)
  password: string;

  /**
   * Compte à application d'authentification : le code à 6 chiffres, ou un
   * code de secours (avec ou sans tiret).
   */
  @IsOptional()
  @IsString()
  @Matches(/^(\d{6}|[A-Za-z0-9][A-Za-z0-9 -]{8,18}[A-Za-z0-9])$/, {
    message: 'Code invalide.',
  })
  code?: string;
}
