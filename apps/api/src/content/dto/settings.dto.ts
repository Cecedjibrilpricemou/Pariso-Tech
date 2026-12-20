import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateIf,
  IsEmail,
} from 'class-validator';
import { LocalizedTextDto } from '../../common/dto/localized-text.dto.js';
import {
  HttpsUrlField,
  LocalizedField,
  OptionalLocalizedField,
} from '../../common/dto/fields.js';

const emptyOr = (value: unknown) =>
  value !== '' && value !== undefined && value !== null;

/** Bandeau de l'accueil. */
export class HeroSettingsDto {
  @LocalizedField()
  headline: LocalizedTextDto;

  @OptionalLocalizedField()
  subheadline?: LocalizedTextDto;
}

export class ContactSettingsDto {
  @ValidateIf((o: ContactSettingsDto) => emptyOr(o.email))
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;
}

export class WhatsappSettingsDto {
  /** Numéro au format international, sans espaces. @example +224620000000 */
  @ValidateIf((o: WhatsappSettingsDto) => emptyOr(o.number))
  @Matches(/^\+[1-9]\d{7,14}$/, {
    message: 'Numéro WhatsApp au format +224620000000.',
  })
  number?: string;
}

export class SocialsSettingsDto {
  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.facebook))
  @HttpsUrlField()
  facebook?: string;

  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.linkedin))
  @HttpsUrlField()
  linkedin?: string;

  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.instagram))
  @HttpsUrlField()
  instagram?: string;

  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.x))
  @HttpsUrlField()
  x?: string;

  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.youtube))
  @HttpsUrlField()
  youtube?: string;

  @ValidateIf((o: SocialsSettingsDto) => emptyOr(o.tiktok))
  @HttpsUrlField()
  tiktok?: string;
}

/** Réglages modifiables et leur format. */
export const SETTINGS_DTOS = {
  hero: HeroSettingsDto,
  contact: ContactSettingsDto,
  whatsapp: WhatsappSettingsDto,
  socials: SocialsSettingsDto,
} as const;

export type SettingKey = keyof typeof SETTINGS_DTOS;
