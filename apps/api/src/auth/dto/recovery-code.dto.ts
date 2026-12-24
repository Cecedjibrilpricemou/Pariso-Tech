import { IsString, Matches } from 'class-validator';

export class RecoveryCodeDto {
  /**
   * Un des codes de secours, avec ou sans tiret.
   * @example K7MXQ-3PZRD
   */
  @IsString()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9 -]{8,18}[A-Za-z0-9]$/, {
    message: 'Code de secours invalide.',
  })
  code: string;
}
