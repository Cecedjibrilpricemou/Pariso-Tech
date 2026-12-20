import type { RequestType } from '#shared/types/site';

/** Les cinq types, dans l'ordre d'affichage. */
export const REQUEST_TYPES: RequestType[] = [
  'DEMO',
  'QUOTE',
  'PARTNERSHIP',
  'SUPPORT',
  'APPLICATION',
];

/** Valeurs de ?type= dans les liens du site (et les codes de l'API). */
const TYPE_ALIASES: Record<string, RequestType> = {
  demo: 'DEMO',
  devis: 'QUOTE',
  partenariat: 'PARTNERSHIP',
  support: 'SUPPORT',
  candidature: 'APPLICATION',
};

export function requestTypeFromQuery(value: unknown): RequestType | null {
  if (typeof value !== 'string') return null;
  if ((REQUEST_TYPES as string[]).includes(value)) return value as RequestType;
  return TYPE_ALIASES[value.toLowerCase()] ?? null;
}

/** Réponses guidées : mêmes codes que l'API (voir answers.dto.ts). */
export const ANSWER_CHOICES = {
  organizationSize: ['1-10', '11-50', '51-200', '200+'],
  projectType: [
    'site_web',
    'application_mobile',
    'plateforme',
    'logiciel_sur_mesure',
    'autre',
  ],
  deadline: ['urgent', '1_3_mois', '3_6_mois', 'flexible'],
  partnershipType: [
    'commercial',
    'technique',
    'investissement',
    'distribution',
    'autre',
  ],
  urgency: ['basse', 'normale', 'haute', 'bloquante'],
} as const;

/** Le message est obligatoire pour ces types (règle de l'API). */
export const MESSAGE_REQUIRED: RequestType[] = [
  'QUOTE',
  'PARTNERSHIP',
  'SUPPORT',
];

export const MESSAGE_MAX = 3000;
export const CV_MAX_BYTES = 5 * 1024 * 1024;

const PHONE_PATTERN = /^\+[1-9]\d{7,14}$/;

/**
 * Numéro saisi librement → format international attendu par l'API.
 * « 620 00 00 00 » (9 chiffres commençant par 6) est un mobile guinéen.
 */
export function normalizePhone(input: string): string {
  let value = input.trim().replace(/[\s.\-()/]/g, '');
  if (value.startsWith('00')) value = `+${value.slice(2)}`;
  if (/^6\d{8}$/.test(value)) value = `+224${value}`;
  if (/^224\d{9}$/.test(value)) value = `+${value}`;
  return value;
}

export const isPhone = (value: string) =>
  PHONE_PATTERN.test(normalizePhone(value));

export const isEmail = (value: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) && value.trim().length <= 254;

export function isUrl(value: string) {
  try {
    const url = new URL(value.trim());
    return (
      (url.protocol === 'https:' || url.protocol === 'http:') &&
      /\.[a-z]{2,}$/i.test(url.hostname)
    );
  } catch {
    return false;
  }
}

/** « linkedin.com/in/nom » → « https://linkedin.com/in/nom ». */
export function withProtocol(value: string) {
  const trimmed = value.trim();
  if (!trimmed || /^[a-z][a-z\d+.-]*:/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
