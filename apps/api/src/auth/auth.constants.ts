/** Cookie de session du back office (httpOnly, jamais lisible par le JavaScript). */
export const SESSION_COOKIE = 'pt_session';
/** Cookie temporaire entre le mot de passe et le code à 6 chiffres. */
export const MFA_COOKIE = 'pt_mfa';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Session fermée après 8 h sans activité… */
export const SESSION_IDLE_MS = 8 * HOUR;
/** …et dans tous les cas après 7 jours. */
export const SESSION_MAX_MS = 7 * DAY;
/** Temps laissé pour saisir le code après le mot de passe. */
export const MFA_CHALLENGE_TTL_MS = 5 * MINUTE;

/** Après 5 échecs consécutifs, le compte est bloqué 15 minutes. */
export const MAX_FAILED_LOGINS = 5;
export const LOCK_DURATION_MS = 15 * MINUTE;

export const TOTP_ISSUER = 'Pariso Tech';

/** Code envoyé par e-mail aux membres : valable 10 minutes… */
export const EMAIL_CODE_TTL_MS = 10 * MINUTE;
/** …5 essais au plus, puis il faut en demander un nouveau. */
export const EMAIL_CODE_MAX_ATTEMPTS = 5;
/** Un nouveau code au plus une fois par minute… */
export const EMAIL_CODE_RESEND_MS = MINUTE;
/** …et 5 envois au plus par quart d'heure. */
export const EMAIL_CODE_MAX_SENDS = 5;
export const EMAIL_CODE_WINDOW_MS = 15 * MINUTE;

/** Réglage du propriétaire (onglet Sécurité) : jamais modifiable par la page Paramètres. */
export const SECURITY_SETTING = 'security';
