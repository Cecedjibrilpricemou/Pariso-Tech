import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { HoneypotDto } from '../../common/anti-spam/honeypot.js';
import { LOCALES, type Locale } from '../../common/i18n/localize.js';
import { ContactChannel, RequestType } from '../../generated/prisma/enums.js';

/** Numéro international, sans espaces : +224620000000. */
export const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

/** Formulaire « Faire une demande ». */
export class SubmitRequestDto extends HoneypotDto {
  @IsEnum(RequestType)
  type: RequestType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  companyName?: string;

  /** Comment l'internaute veut être recontacté. */
  @IsEnum(ContactChannel)
  channel: ContactChannel;

  /** Obligatoire si la réponse se fait par e-mail. */
  @ValidateIf(
    (o: SubmitRequestDto) =>
      o.channel === ContactChannel.EMAIL || Boolean(o.email),
  )
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email?: string;

  /** Obligatoire si la réponse se fait par WhatsApp. @example +224620000000 */
  @ValidateIf(
    (o: SubmitRequestDto) =>
      o.channel === ContactChannel.WHATSAPP || Boolean(o.phone),
  )
  @Matches(PHONE_PATTERN, {
    message: 'Numéro au format international : +224620000000.',
  })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(3000)
  message?: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;

  /** Service concerné (devis). */
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  /** Application concernée (démo, support). */
  @IsOptional()
  @IsUUID()
  productId?: string;

  /** Offre visée (candidature) ; absente pour une candidature spontanée. */
  @IsOptional()
  @IsUUID()
  jobOfferId?: string;

  /** Créneau de démo choisi (démo uniquement). */
  @IsOptional()
  @IsUUID()
  slotId?: string;

  /** Réponses aux questions propres au type de demande. */
  @IsOptional()
  @IsObject()
  answers?: Record<string, unknown>;
}
