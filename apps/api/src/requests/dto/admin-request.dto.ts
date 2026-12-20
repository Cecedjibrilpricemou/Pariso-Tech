import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../admin/dto/pagination-query.dto.js';
import {
  AppointmentStatus,
  RequestStatus,
  RequestType,
} from '../../generated/prisma/enums.js';

export class RequestsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(RequestStatus)
  status?: RequestStatus;

  @IsOptional()
  @IsEnum(RequestType)
  type?: RequestType;

  /** Recherche dans le nom, l'entreprise, l'e-mail et le téléphone. */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}

export class UpdateRequestStatusDto {
  /** NEW, IN_PROGRESS, QUOTE_SENT, WON ou LOST. */
  @IsEnum(RequestStatus)
  status: RequestStatus;
}

export class CreateNoteDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(5000)
  content: string;
}

export class UpdateAppointmentDto {
  /** DONE (démo faite) ou CANCELLED (annulée : le créneau redevient libre). */
  @IsIn([AppointmentStatus.DONE, AppointmentStatus.CANCELLED])
  status: AppointmentStatus;
}
