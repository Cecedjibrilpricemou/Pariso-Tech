import {
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../admin/dto/pagination-query.dto.js';
import { HoneypotDto } from '../common/anti-spam/honeypot.js';
import { LOCALES, type Locale } from '../common/i18n/localize.js';
import { MessageStatus, MessageSubject } from '../generated/prisma/enums.js';
import { PHONE_PATTERN } from '../requests/dto/submit-request.dto.js';

/** Formulaire « Écrivez-nous » de l'accueil. */
export class SubmitMessageDto extends HoneypotDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  fullName: string;

  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email: string;

  /** Facultatif. @example +224620000000 */
  @IsOptional()
  @Matches(PHONE_PATTERN, {
    message: 'Numéro au format international, par exemple +224620000000.',
  })
  phone?: string;

  /** QUESTION, PROJECT, PARTNERSHIP ou OTHER. */
  @IsEnum(MessageSubject)
  subject: MessageSubject;

  @IsString()
  @MinLength(10, { message: 'message : 10 caractères au moins.' })
  @MaxLength(2000)
  message: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

/** Réponse de l'internaute depuis son lien. */
export class VisitorReplyDto extends HoneypotDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  content: string;
}

/** Réponse de l'équipe, envoyée par e-mail. */
export class TeamReplyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content: string;
}

export class MessagesQueryDto extends PaginationQueryDto {
  /** Sans statut : tous les messages sauf les archivés. */
  @IsOptional()
  @IsEnum(MessageStatus)
  status?: MessageStatus;

  /** Recherche dans le nom, l'e-mail, le téléphone et le message. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class UpdateMessageStatusDto {
  /** NEW, READ, ANSWERED ou ARCHIVED. */
  @IsEnum(MessageStatus)
  status: MessageStatus;
}
