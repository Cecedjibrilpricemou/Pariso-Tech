/**
 * Fausse API pour les tests du site (Playwright) : sans base de données ni
 * NestJS. Elle répond aux appels du serveur Nuxt (NUXT_API_BASE) et à ceux du
 * navigateur, que les tests lui relaient (voir fixtures.ts).
 *
 * Elle garde en mémoire ce que le site lui envoie ; les tests le lisent et la
 * remettent à zéro par /__test/state et /__test/reset.
 */
import { createServer } from 'node:http';

const PORT = Number(process.env.MOCK_API_PORT ?? 3101);
/** Seul code accepté par la vérification en deux étapes. */
const CODE = '123456';

const fresh = () => ({
  loggedIn: false,
  settings: { contact: { email: 'contact@exemple.test' } },
  profile: {
    id: 'a1',
    email: 'admin@exemple.test',
    name: null,
    avatarUrl: null,
    pendingEmail: null,
    totpEnabled: true,
    lastLoginAt: null,
    passwordChangedAt: '2026-12-01T10:00:00.000Z',
  },
  /** Corps reçus, par « MÉTHODE /chemin ». */
  received: {},
});
let state = fresh();

const today = new Date().toISOString().slice(0, 10);
const EMPTY_PAGE = { items: [], total: 0, page: 1, limit: 20 };

/** Texte dans la langue demandée, repli sur le français (comme l'API). */
const localize = (value, locale) => (value ? value[locale] || value.fr : null);
/** Ce que /auth/me renvoie : la personne connectée. */
const identity = () => {
  const { id, email, name, avatarUrl } = state.profile;
  return { id, email, name, avatarUrl };
};

function route(method, path, query, body) {
  const key = `${method} ${path}`;
  if (method !== 'GET') state.received[key] = body;

  // Contrôle par les tests
  if (key === 'POST /__test/reset') return [200, (state = fresh(), {})];
  if (key === 'GET /__test/state') return [200, state];
  if (key === 'POST /__test/login') return [200, (state.loggedIn = true, {})];

  // Site public
  if (key === 'GET /api/public/settings')
    return [200, { contact: state.settings.contact ?? {}, whatsapp: {}, socials: {}, images: {} }];
  if (key === 'GET /api/public/home')
    return [
      200,
      {
        locale: query.get('locale') === 'en' ? 'en' : 'fr',
        settings: { contact: state.settings.contact ?? {}, whatsapp: {}, socials: {}, hero: { headline: null, subheadline: null }, images: {} },
        sections: [{ key: 'products', title: null, subtitle: null }],
        keyFigures: null,
        products: [
          {
            slug: 'kalan-ecole',
            kind: 'PLATFORM',
            name: 'Kalan École',
            tagline: 'La vie de l’école, des inscriptions aux bulletins.',
            logo: null,
            preview: null,
            websiteUrl: 'https://kalan.exemple.test',
          },
        ],
        services: null,
        projects: null,
        testimonials: null,
        reviews: null,
        partners: null,
        values: null,
        posts: null,
        faqs: null,
      },
    ];
  if (key === 'GET /api/public/request-options')
    return [
      200,
      {
        products: [{ id: 'p1', slug: 'kalan-ecole', name: 'Kalan École', kind: 'PLATFORM' }],
        services: [{ id: 's1', slug: 'developpement-web', title: 'Développement web' }],
        jobs: [],
      },
    ];
  if (key === 'GET /api/public/demo-slots') return [200, []];
  if (key === 'POST /api/public/requests') return [201, { reference: 'PT-2026-0099', status: 'received', appointment: null }];
  if (key === 'POST /api/public/analytics/pageview') return [204, null];
  if (key === 'GET /api/public/legal') {
    const legal = state.settings.legal ?? {};
    const locale = query.get('locale') === 'en' ? 'en' : 'fr';
    return [
      200,
      {
        notice: localize(legal.notice, locale),
        privacy: localize(legal.privacy, locale),
        updatedAt: state.settings.legal ? new Date().toISOString() : null,
      },
    ];
  }

  // Connexion au back office
  if (key === 'GET /api/auth/me')
    return state.loggedIn ? [200, identity()] : [401, { message: 'Connectez-vous.' }];
  if (key === 'POST /api/auth/login') return [200, { next: 'totp' }];
  if (key === 'POST /api/auth/totp') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    state.loggedIn = true;
    return [200, identity()];
  }
  if (key === 'POST /api/auth/logout') return [204, (state.loggedIn = false, null)];

  // Back office
  if (path.startsWith('/api/admin/') && !state.loggedIn) return [401, { message: 'Connectez-vous.' }];
  if (key === 'GET /api/admin/settings') return [200, state.settings];
  if (key === 'GET /api/admin/profile') return [200, state.profile];
  if (key === 'PATCH /api/admin/profile') return [200, Object.assign(state.profile, { name: body?.name?.trim() || null })];
  if (key === 'POST /api/admin/profile/avatar') return [201, Object.assign(state.profile, { avatarUrl: '/favicon.ico' })];
  if (key === 'DELETE /api/admin/profile/avatar') return [200, Object.assign(state.profile, { avatarUrl: null })];
  if (key === 'POST /api/admin/profile/email') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    return [201, Object.assign(state.profile, { pendingEmail: body.newEmail })];
  }
  if (key === 'DELETE /api/admin/profile/email') return [200, Object.assign(state.profile, { pendingEmail: null })];
  if (key === 'GET /api/admin/sessions')
    return [200, [{ id: 's1', current: true, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130', ipAddress: null, lastUsedAt: new Date().toISOString() }]];
  const setting = path.match(/^\/api\/admin\/settings\/([a-z_]+)$/);
  if (method === 'PUT' && setting) return [200, (state.settings[setting[1]] = body)];
  if (key === 'GET /api/admin/analytics/summary')
    return [
      200,
      {
        period: { from: today, to: today, days: 30 },
        previous: { from: today, visits: 0, requests: 0 },
        visits: { total: 0, byDay: [], topPages: [] },
        requests: { total: 0, byType: {}, byStatus: {}, byService: [], won: 0, lost: 0, winRate: null, conversionRate: null },
      },
    ];
  if (key === 'GET /api/admin/demo-slots') return [200, []];
  // Ajout d'un contenu : renvoyé avec un identifiant, comme l'API.
  if (method === 'POST' && /^\/api\/admin\/(services|projects|products|posts|faqs|partners|testimonials|values|jobs|key-figures)$/.test(path)) {
    state.created = (state.created ?? 0) + 1;
    return [201, { id: `c${state.created}`, isVisible: true, ...body }];
  }
  if (method === 'GET' && path.startsWith('/api/admin/')) return [200, EMPTY_PAGE];

  return [404, { statusCode: 404, message: `Pas de réponse simulée pour ${key}` }];
}

createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => (raw += chunk));
  req.on('end', () => {
    const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
    let body = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = raw;
    }
    const [status, json] = route(req.method ?? 'GET', url.pathname, url.searchParams, body);
    res.writeHead(status, json === null ? {} : { 'Content-Type': 'application/json' });
    res.end(json === null ? undefined : JSON.stringify(json));
  });
}).listen(PORT, '127.0.0.1', () => console.log(`Fausse API sur http://127.0.0.1:${PORT}`));
