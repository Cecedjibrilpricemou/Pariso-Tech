import { Matches } from 'class-validator';

export class TotpCodeDto {
  /**
   * Code à 6 chiffres affiché par l'appli d'authentification.
   * @example 123456
   */
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}
