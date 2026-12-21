/** Outils du back office (pages/[espace]). */

/** Pages du back office : leurs noms commencent par « espace ». */
export function isEspaceRoute(name: unknown): boolean {
  return typeof name === 'string' && (name === 'espace' || name.startsWith('espace-'));
}

/** Adresse secrète acceptée : 8 caractères ou plus, minuscules, chiffres, tirets. */
export function isValidAdminPath(value: unknown): value is string {
  return typeof value === 'string' && /^[a-z0-9-]{8,64}$/.test(value);
}

export const REQUEST_STATUSES = ['NEW', 'IN_PROGRESS', 'QUOTE_SENT', 'WON', 'LOST'] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const STATUS_LABELS: Record<RequestStatus, string> = {
  NEW: 'Nouvelle',
  IN_PROGRESS: 'En cours',
  QUOTE_SENT: 'Devis envoyé',
  WON: 'Gagnée',
  LOST: 'Perdue',
};

export const TYPE_LABELS: Record<string, string> = {
  DEMO: 'Démonstration',
  QUOTE: 'Devis',
  PARTNERSHIP: 'Partenariat',
  SUPPORT: 'Support',
  APPLICATION: 'Candidature',
};

export const CHANNEL_LABELS: Record<string, string> = {
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
};

/** « réponse par WhatsApp », « réponse par e-mail ». */
export const CHANNEL_PHRASES: Record<string, string> = {
  WHATSAPP: 'par WhatsApp',
  EMAIL: 'par e-mail',
};

/** Questions guidées (voir le formulaire du site). */
export const ANSWER_LABELS: Record<string, string> = {
  organizationSize: 'Taille de l’organisation',
  projectType: 'Type de projet',
  budget: 'Budget',
  deadline: 'Délai',
  partnershipType: 'Type de partenariat',
  organizationWebsite: 'Site web',
  urgency: 'Urgence',
  linkedinUrl: 'LinkedIn',
  portfolioUrl: 'Portfolio',
};

const TIME_ZONE = 'Africa/Conakry';

/** « lun. 21 déc. 2026, 09:00 » en heure de Conakry. */
export function formatDateTime(value: string | Date, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
    ...options,
  }).format(new Date(value));
}

export function formatDay(value: string | Date) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(value));
}

export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  );
}

/** « il y a 3 h », « hier »… pour les listes. */
export function formatAgo(value: string | Date, now = Date.now()) {
  const minutes = Math.round((now - new Date(value).getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat('fr-FR', { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-Math.max(minutes, 0), 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(-days, 'day');
  return formatDateTime(value, { timeStyle: undefined });
}

/** Message d'erreur de l'API (déjà en français), sinon un message général. */
export function apiErrorMessage(error: unknown, fallback = 'L’opération n’a pas abouti. Réessayez.') {
  const data = (error as { data?: { message?: unknown } }).data;
  const message = data?.message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message.join(' ');
  return fallback;
}
