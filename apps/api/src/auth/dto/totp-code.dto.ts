import { Matches } from 'class-validator';

export class TotpCodeDto {
  /**
   * Code à 6 chiffres : appli d'authentification ou code reçu par e-mail.
   * @example 123456
   */
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}
