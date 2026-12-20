import { IsIn, IsOptional, IsString, IsUrl, MaxLength } from 'class-validator';
import { RequestType } from '../../generated/prisma/enums.js';

/**
 * Questions guidées : chaque type de demande a les siennes.
 * Les valeurs sont des codes ; le site affiche leur libellé traduit.
 */

export const ORGANIZATION_SIZES = ['1-10', '11-50', '51-200', '200+'] as const;
export const PROJECT_TYPES = [
  'site_web',
  'application_mobile',
  'plateforme',
  'logiciel_sur_mesure',
  'autre',
] as const;
export const DEADLINES = [
  'urgent',
  '1_3_mois',
  '3_6_mois',
  'flexible',
] as const;
export const PARTNERSHIP_TYPES = [
  'commercial',
  'technique',
  'investissement',
  'distribution',
  'autre',
] as const;
export const URGENCIES = ['basse', 'normale', 'haute', 'bloquante'] as const;

const url = () =>
  IsUrl({ protocols: ['https', 'http'], require_protocol: true });

export class DemoAnswersDto {
  /** Taille de l'organisation. */
  @IsOptional()
  @IsIn(ORGANIZATION_SIZES)
  organizationSize?: (typeof ORGANIZATION_SIZES)[number];
}

export class QuoteAnswersDto {
  @IsIn(PROJECT_TYPES)
  projectType: (typeof PROJECT_TYPES)[number];

  /** Budget envisagé, en texte libre. @example 20 à 50 millions GNF */
  @IsOptional()
  @IsString()
  @MaxLength(100)
  budget?: string;

  @IsOptional()
  @IsIn(DEADLINES)
  deadline?: (typeof DEADLINES)[number];
}

export class PartnershipAnswersDto {
  @IsIn(PARTNERSHIP_TYPES)
  partnershipType: (typeof PARTNERSHIP_TYPES)[number];

  @IsOptional()
  @url()
  @MaxLength(300)
  organizationWebsite?: string;
}

export class SupportAnswersDto {
  @IsIn(URGENCIES)
  urgency: (typeof URGENCIES)[number];
}

export class ApplicationAnswersDto {
  @IsOptional()
  @url()
  @MaxLength(300)
  linkedinUrl?: string;

  @IsOptional()
  @url()
  @MaxLength(300)
  portfolioUrl?: string;
}

export const ANSWERS_DTOS: Record<RequestType, new () => object> = {
  DEMO: DemoAnswersDto,
  QUOTE: QuoteAnswersDto,
  PARTNERSHIP: PartnershipAnswersDto,
  SUPPORT: SupportAnswersDto,
  APPLICATION: ApplicationAnswersDto,
};
