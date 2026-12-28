import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { PERMISSIONS } from '../../auth/permissions.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

const PERMISSION_MESSAGE = `Droit inconnu. Droits possibles : ${PERMISSIONS.join(', ')}.`;

export class PermissionsDto {
  @IsArray()
  @ArrayUnique()
  @IsIn(PERMISSIONS, { each: true, message: PERMISSION_MESSAGE })
  permissions: string[];
}

/** Invitation : le propriétaire confirme avec son mot de passe et son code. */
export class InviteAdminDto extends PermissionsDto {
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  @MaxLength(254)
  email: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  name?: string;

  /**
   * Adresse de la page de connexion (« /<adresse secrète>/connexion »),
   * montrée à la personne invitée seulement après l'acceptation.
   */
  @Matches(/^\/[A-Za-z0-9_-]{1,64}\/connexion$/, {
    message: 'Adresse de connexion invalide.',
  })
  loginPath: string;

  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}

export class AcceptInvitationDto {
  @IsString()
  @MaxLength(100)
  token: string;

  @IsString()
  @MinLength(12, { message: 'Le mot de passe doit contenir au moins 12 caractères.' })
  @MaxLength(128)
  password: string;
}

export class AuditQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsUUID()
  adminId?: string;
}

/** Action sensible du propriétaire : mot de passe et code de l'application. */
export class OwnerConfirmDto {
  @IsString()
  @MaxLength(128)
  currentPassword: string;

  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres.' })
  code: string;
}

/** Onglet Sécurité : application d'authentification exigée pour tous. */
export class SecuritySettingDto extends OwnerConfirmDto {
  @IsBoolean()
  requireTotp: boolean;
}
