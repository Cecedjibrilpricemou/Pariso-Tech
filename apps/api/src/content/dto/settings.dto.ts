import {
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
  IsEmail,
} from 'class-validator';
import {
  LocalizedLongTextDto,
  LocalizedTextDto,
} from '../../common/dto/localized-text.dto.js';
import {
  HttpsUrlField,
  LocalizedField,
  LocalizedLongField,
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

/**
 * Photos de l'accueil, choisies dans la médiathèque. Sans photo choisie,
 * le site affiche sa photo par défaut.
 */
export class HomeImagesSettingsDto {
  /** Photo du bandeau d'accueil. */
  @IsOptional()
  @IsUUID()
  hero?: string | null;

  /** Photo du bloc « Comment nous travaillons ». */
  @IsOptional()
  @IsUUID()
  process?: string | null;

  /** Photo du bloc « L'équipe ». */
  @IsOptional()
  @IsUUID()
  team?: string | null;
}

/** Photos d'en-tête des pages intérieures, choisies dans la médiathèque. */
export class PageImagesSettingsDto {
  /** Page « Faire une demande ». */
  @IsOptional()
  @IsUUID()
  request?: string | null;

  /** Page « Actualités ». */
  @IsOptional()
  @IsUUID()
  news?: string | null;

  /** Page « Carrières ». */
  @IsOptional()
  @IsUUID()
  careers?: string | null;
}

/**
 * Logo du site, choisi dans la médiathèque : en-tête, pied de page,
 * back office, e-mails et onglet du navigateur. Sans logo : le P du site.
 */
export class BrandSettingsDto {
  @IsOptional()
  @IsUUID()
  logo?: string | null;
}

/** Réglages de photos et leurs emplacements. */
export const IMAGE_SETTINGS = {
  home_images: ['hero', 'process', 'team'],
  page_images: ['request', 'news', 'careers'],
  brand: ['logo'],
} as const;
export type ImageSettingKey = keyof typeof IMAGE_SETTINGS;
export const isImageSetting = (key: string): key is ImageSettingKey =>
  key in IMAGE_SETTINGS;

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

/**
 * Mentions légales et politique de confidentialité, en Markdown.
 * Un texte absent : le site affiche son texte par défaut.
 */
export class LegalSettingsDto {
  @IsOptional()
  @LocalizedLongField()
  notice?: LocalizedLongTextDto;

  @IsOptional()
  @LocalizedLongField()
  privacy?: LocalizedLongTextDto;
}

/** E-mails envoyés par le site. Jamais servis au public. */
export class NotificationsSettingsDto {
  /** Reçoit l'alerte de chaque nouvelle demande. Vide : ALERT_EMAIL du serveur. */
  @ValidateIf((o: NotificationsSettingsDto) => emptyOr(o.alertEmail))
  @IsEmail({}, { message: 'Adresse des alertes invalide.' })
  alertEmail?: string;

  /** Adresse où arrivent les réponses des clients à l'accusé de réception. */
  @ValidateIf((o: NotificationsSettingsDto) => emptyOr(o.replyTo))
  @IsEmail({}, { message: 'Adresse de réponse invalide.' })
  replyTo?: string;
}

/** Réglages modifiables et leur format. */
export const SETTINGS_DTOS = {
  hero: HeroSettingsDto,
  contact: ContactSettingsDto,
  whatsapp: WhatsappSettingsDto,
  socials: SocialsSettingsDto,
  home_images: HomeImagesSettingsDto,
  page_images: PageImagesSettingsDto,
  brand: BrandSettingsDto,
  legal: LegalSettingsDto,
  notifications: NotificationsSettingsDto,
} as const;

export type SettingKey = keyof typeof SETTINGS_DTOS;
