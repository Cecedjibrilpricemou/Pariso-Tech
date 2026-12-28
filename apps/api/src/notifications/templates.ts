import type { Locale } from '../common/i18n/localize.js';

/** Tout texte venant d'un internaute est échappé avant d'aller dans le HTML. */
/** Valeur affichable : texte, nombre, date ; le reste en JSON. */
export function toText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean')
    return String(value);
  if (value instanceof Date) return value.toISOString();
  return JSON.stringify(value);
}

export function escapeHtml(value: unknown): string {
  return toText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const NAVY = '#0b1d3a';
const ORANGE = '#F28C28';

/** Repères du P du bandeau, remplacé par le logo du site s'il y en a un. */
export const LOGO_START = '<!--logo-->';
export const LOGO_END = '<!--/logo-->';

/** Mise en page commune : bandeau bleu nuit, contenu sur fond blanc. */
export function layout(title: string, body: string) {
  return `<!doctype html>
<html><body style="margin:0;background:#f3f4f6;font-family:Inter,Arial,sans-serif;color:#111827">
<table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 0"><tr><td align="center">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden">
<tr><td style="background:${NAVY};padding:20px 24px;color:#ffffff;font-size:18px;font-weight:700">
${LOGO_START}<span style="display:inline-block;width:28px;height:28px;line-height:28px;text-align:center;background:#ffffff;color:${NAVY};border-radius:4px;margin-right:8px">P</span>${LOGO_END}Pariso Tech</td></tr>
<tr><td style="padding:24px"><h1 style="margin:0 0 16px;font-size:20px;color:${NAVY}">${escapeHtml(title)}</h1>${body}</td></tr>
</table></td></tr></table></body></html>`;
}

export function button(label: string, url: string) {
  return `<p style="margin:24px 0 0"><a href="${escapeHtml(url)}" style="background:${ORANGE};color:#ffffff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:600">${escapeHtml(label)}</a></p>`;
}

/** Tableau « libellé : valeur » ; les lignes vides sont omises. */
export function rows(entries: [string, unknown][]) {
  const lines = entries
    .filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    )
    .map(
      ([label, value]) =>
        `<tr><td style="padding:6px 12px 6px 0;color:#6b7280;vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:6px 0;white-space:pre-wrap">${escapeHtml(value)}</td></tr>`,
    )
    .join('');
  return `<table cellpadding="0" cellspacing="0" style="font-size:14px">${lines}</table>`;
}

export const textRows = (entries: [string, unknown][]) =>
  entries
    .filter(
      ([, value]) => value !== null && value !== undefined && value !== '',
    )
    .map(([label, value]) => `${label} : ${toText(value)}`)
    .join('\n');

export const REQUEST_TYPE_LABELS: Record<Locale, Record<string, string>> = {
  fr: {
    DEMO: 'Démo',
    QUOTE: 'Devis',
    PARTNERSHIP: 'Partenariat',
    SUPPORT: 'Support',
    APPLICATION: 'Candidature',
  },
  en: {
    DEMO: 'Demo',
    QUOTE: 'Quote',
    PARTNERSHIP: 'Partnership',
    SUPPORT: 'Support',
    APPLICATION: 'Job application',
  },
};

export const CHANNEL_LABELS: Record<Locale, Record<string, string>> = {
  fr: { WHATSAPP: 'WhatsApp', EMAIL: 'E-mail' },
  en: { WHATSAPP: 'WhatsApp', EMAIL: 'Email' },
};

export function formatDate(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'fr-FR', {
    dateStyle: 'full',
    timeStyle: 'short',
    timeZone: 'Africa/Conakry',
  }).format(date);
}
