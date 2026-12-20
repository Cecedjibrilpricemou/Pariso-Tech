import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { PaginationQueryDto } from '../admin/dto/pagination-query.dto.js';
import { HoneypotDto } from '../common/anti-spam/honeypot.js';
import { LOCALES, type Locale } from '../common/i18n/localize.js';
import { ReviewStatus } from '../generated/prisma/enums.js';

/** Avis laissé par un internaute depuis le site. */
export class SubmitReviewDto extends HoneypotDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  authorName: string;

  /** Note de 1 à 5. */
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @IsString()
  @MinLength(10, {
    message: 'Le commentaire doit contenir au moins 10 caractères.',
  })
  @MaxLength(1000)
  comment: string;

  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

export class ModerateReviewDto {
  /** PUBLISHED pour afficher l'avis, REJECTED pour le refuser. */
  @IsIn([ReviewStatus.PUBLISHED, ReviewStatus.REJECTED, ReviewStatus.PENDING])
  status: ReviewStatus;
}

export class ReviewsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(Object.values(ReviewStatus))
  status?: ReviewStatus;
}
