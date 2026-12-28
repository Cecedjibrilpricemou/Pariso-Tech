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

export const STATUS_LABELS: Record<RequestStatus, string> = trRecord({
  NEW: 'Nouvelle',
  IN_PROGRESS: 'En cours',
  QUOTE_SENT: 'Devis envoyé',
  WON: 'Gagnée',
  LOST: 'Perdue',
});

export const TYPE_LABELS: Record<string, string> = trRecord({
  DEMO: 'Démonstration',
  QUOTE: 'Devis',
  PARTNERSHIP: 'Partenariat',
  SUPPORT: 'Support',
  APPLICATION: 'Candidature',
});

export const CHANNEL_LABELS: Record<string, string> = trRecord({
  WHATSAPP: 'WhatsApp',
  EMAIL: 'E-mail',
});

/** « réponse par WhatsApp », « réponse par e-mail ». */
export const CHANNEL_PHRASES: Record<string, string> = trRecord({
  WHATSAPP: 'par WhatsApp',
  EMAIL: 'par e-mail',
});

export const MESSAGE_STATUSES = ['NEW', 'READ', 'ANSWERED', 'ARCHIVED'] as const;

export const MESSAGE_STATUS_LABELS: Record<(typeof MESSAGE_STATUSES)[number], string> = trRecord({
  NEW: 'Nouveau',
  READ: 'Lu',
  ANSWERED: 'Répondu',
  ARCHIVED: 'Archivé',
});

export const MESSAGE_SUBJECT_LABELS: Record<string, string> = trRecord({
  QUESTION: 'Question',
  PROJECT: 'Projet',
  PARTNERSHIP: 'Partenariat',
  OTHER: 'Autre',
});

/** Questions guidées (voir le formulaire du site). */
export const ANSWER_LABELS: Record<string, string> = trRecord({
  organizationSize: 'Taille de l’organisation',
  projectType: 'Type de projet',
  budget: 'Budget',
  deadline: 'Délai',
  partnershipType: 'Type de partenariat',
  organizationWebsite: 'Site web',
  urgency: 'Urgence',
  linkedinUrl: 'LinkedIn',
  portfolioUrl: 'Portfolio',
});

const TIME_ZONE = 'Africa/Conakry';

/** « lun. 21 déc. 2026, 09:00 » en heure de Conakry. */
export function formatDateTime(value: string | Date, options: Intl.DateTimeFormatOptions = {}) {
  return new Intl.DateTimeFormat(boLocale(), {
    timeZone: TIME_ZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
    ...options,
  }).format(new Date(value));
}

export function formatDay(value: string | Date) {
  return new Intl.DateTimeFormat(boLocale(), {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(value));
}

export function formatTime(value: string | Date) {
  return new Intl.DateTimeFormat(boLocale(), { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit' }).format(
    new Date(value),
  );
}

/** « il y a 3 h », « hier »… pour les listes. */
export function formatAgo(value: string | Date, now = Date.now()) {
  const minutes = Math.round((now - new Date(value).getTime()) / 60_000);
  const rtf = new Intl.RelativeTimeFormat(boLocale(), { numeric: 'auto' });
  if (minutes < 60) return rtf.format(-Math.max(minutes, 0), 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (days < 30) return rtf.format(-days, 'day');
  return formatDateTime(value, { timeStyle: undefined });
}

/** Messages selon le code de réponse, quand l'API n'en donne pas en français. */
const STATUS_MESSAGES: Record<number, string> = {
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: 'Cette action n’est pas autorisée.',
  404: 'Élément introuvable : il a peut-être été supprimé entre-temps.',
  413: 'Le fichier est trop lourd.',
  429: 'Trop d’actions en peu de temps. Patientez une minute, puis réessayez.',
};
const SERVER_ERROR = 'Le serveur a rencontré une erreur. Réessayez dans un instant.';
export const NETWORK_ERROR = 'Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.';

/**
 * Messages techniques en anglais renvoyés par le framework de l'API
 * (« Too Many Requests », « Cannot GET /… », « Forbidden resource »…) :
 * jamais montrés tels quels.
 */
const TECHNICAL_MESSAGE =
  /^(ThrottlerException|Cannot [A-Z]+ |Unauthorized$|Forbidden|Not Found$|Bad Request$|Payload Too Large$|request entity too large$|Internal server error$|Too Many Requests$|File too large$|Unexpected field$)/i;

/**
 * Message d'erreur à afficher : celui de l'API quand il est en français,
 * sinon un message selon le code de réponse, sinon le message général.
 */
export function apiErrorMessage(error: unknown, fallback = 'L’opération n’a pas abouti. Réessayez.') {
  const { data, statusCode, status } = (error ?? {}) as {
    data?: { message?: unknown };
    statusCode?: number;
    status?: number;
  };
  const code = statusCode ?? status;
  // Traduit si l'anglais est choisi (messages connus du dictionnaire ; sinon le français de l'API).
  if (!code) return tr(error instanceof Error && error.name === 'FetchError' ? NETWORK_ERROR : fallback);
  if (code >= 500) return tr(SERVER_ERROR);

  const raw = data?.message;
  const message = typeof raw === 'string' ? raw : Array.isArray(raw) ? raw.filter((m) => typeof m === 'string').join(' ') : '';
  // Seul message de l'API avec un nombre variable : traduit à part.
  const wait = /^Trop de tentatives\. Réessayez dans (\d+) minutes?\.$/.exec(message);
  if (wait) {
    const n = Number(wait[1]);
    return trn(n, 'Trop de tentatives. Réessayez dans {n} minute.', 'Trop de tentatives. Réessayez dans {n} minutes.');
  }
  if (message && !TECHNICAL_MESSAGE.test(message)) return tr(message);
  return tr(STATUS_MESSAGES[code] ?? fallback);
}
