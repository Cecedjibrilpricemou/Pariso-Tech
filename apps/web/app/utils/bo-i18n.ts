/**
 * Back office en français ou en anglais.
 *
 * Le français reste le texte de référence, écrit dans le code :
 *   tr('Enregistrer')                       -> « Save » en anglais
 *   tr('Invitation envoyée à {email}.', { email })
 * L'anglais est dans i18n/back-office.en.json (clé = phrase française).
 * Phrase sans traduction : le français s'affiche (le test e2e/traductions le signale).
 *
 * Le choix est gardé dans le navigateur. Le back office n'est affiché que
 * dans le navigateur (ClientOnly) : un seul état, côté client, suffit.
 */
import EN from '../../i18n/back-office.en.json';

export type BoLang = 'fr' | 'en';
export const BO_LANG_KEY = 'pariso-bo-langue';
const english = EN as Record<string, string>;

export const boLang = ref<BoLang>('fr');

type Params = Record<string, string | number | null | undefined>;

export function tr(fr: string, params?: Params): string {
  let text = boLang.value === 'en' ? (english[fr] ?? fr) : fr;
  if (params) text = text.replace(/\{(\w+)\}/g, (all, key: string) => (key in params ? String(params[key] ?? '') : all));
  return text;
}

/** Format des dates et des nombres dans la langue du back office. */
export const boLocale = () => (boLang.value === 'en' ? 'en-GB' : 'fr-FR');

export function loadBoLang() {
  try {
    boLang.value = localStorage.getItem(BO_LANG_KEY) === 'en' ? 'en' : 'fr';
  } catch {
    boLang.value = 'fr';
  }
}

export function setBoLang(next: BoLang) {
  boLang.value = next;
  try {
    localStorage.setItem(BO_LANG_KEY, next);
  } catch {
    // Navigation privée stricte : le choix vaut pour la session.
  }
}

/**
 * Phrase au singulier ou au pluriel, {n} remplacé par le nombre.
 *   trn(n, '{n} image ajoutée', '{n} images ajoutées')
 * Règle française (0 et 1 au singulier) ou anglaise (1 seul au singulier).
 */
export function trn(n: number, one: string, many: string, params: Params = {}) {
  const singular = boLang.value === 'en' ? n === 1 : n <= 1;
  return tr(singular ? one : many, { n, ...params });
}

/**
 * Libellés fixes (statuts, types…) traduits à la lecture : `LABELS[key]`
 * donne le texte dans la langue choisie, sans changer les pages qui les lisent.
 */
export function trRecord<T extends Record<string, string>>(labels: T): T {
  return new Proxy(labels, {
    get: (target, key, receiver) => {
      const value = Reflect.get(target, key, receiver);
      return typeof key === 'string' && typeof value === 'string' ? tr(value) : value;
    },
  });
}

const TEXT_KEYS = new Set(['title', 'one', 'where', 'label', 'help', 'placeholder', 'on', 'off', 'hint']);

/** Copie d'une description (rubrique, champs…) avec ses textes traduits ; le reste ne change pas. */
export function trDeep<T>(value: T): T {
  if (Array.isArray(value)) return value.map((v) => trDeep(v)) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, v]) => [key, typeof v === 'string' && TEXT_KEYS.has(key) ? tr(v) : typeof v === 'object' ? trDeep(v) : v]),
  ) as T;
}
