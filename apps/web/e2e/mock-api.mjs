/**
 * Fausse API pour les tests du site (Playwright) : sans base de données ni
 * NestJS. Elle répond aux appels du serveur Nuxt (NUXT_API_BASE) et à ceux du
 * navigateur, que les tests lui relaient (voir fixtures.ts).
 *
 * Elle garde en mémoire ce que le site lui envoie ; les tests le lisent et la
 * remettent à zéro par /__test/state et /__test/reset.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';

/** Toute image envoyée (/api/uploads/…) : l'icône du site, pour voir un vrai logo. */
const UPLOAD = readFileSync(new URL('../public/icons/icon-192.png', import.meta.url));
/** Une image de la médiathèque, proposée dans le choix d'images. */
const LOGO_MEDIA = {
  id: 'm-logo',
  variants: [{ width: 192, height: 192, file: 'm-logo-192.webp' }],
  alt: { fr: 'Logo' },
  width: 192,
  height: 192,
  originalName: 'logo.png',
  sizeBytes: 4000,
  createdAt: new Date().toISOString(),
};
/** Logo du site tel que le sert /public/settings, ou null. */
const publicLogo = () =>
  state.settings.brand?.logo
    ? { src: '/api/uploads/m-logo-192.webp', srcset: '', width: 192, height: 192, alt: '', icon: `/api/uploads/brand-${state.settings.brand.logo}.png` }
    : null;

const PORT = Number(process.env.MOCK_API_PORT ?? 3101);
/** Seul code accepté par la vérification en deux étapes (application ou e-mail). */
const CODE = '123456';
/** Code de secours accepté par la fausse API. */
const RECOVERY_CODE = 'ABCDE-FGHJK';

const KALAN = {
  slug: 'kalan-ecole',
  kind: 'PLATFORM',
  name: 'Kalan École',
  tagline: 'La vie de l’école, des inscriptions aux bulletins.',
  logo: null,
  preview: null,
  websiteUrl: 'https://kalan.exemple.test',
};

/** Capture servie par la fausse API (l'icône du site, quelle que soit la taille annoncée). */
const shot = (width, height) => ({ src: `/api/uploads/capture-${width}.webp`, srcset: '', width, height, alt: '' });

/** N services de test, chacun avec une icône. */
const someServices = (count) =>
  Array.from({ length: count }, (_, i) => ({
    slug: `service-${i + 1}`,
    title: `Service ${i + 1}`,
    description: 'Conception, développement et mise en ligne, avec un suivi après le lancement.',
    icon: ['webapp', 'mobile', 'ai', 'maintenance'][i % 4],
  }));

/** N plateformes de test : textes courts et longs, avec ou sans site. */
const someProducts = (count) =>
  Array.from({ length: count }, (_, i) =>
    i === 0
      ? KALAN
      : {
          slug: `plateforme-${i + 1}`,
          kind: i % 2 ? 'APPLICATION' : 'PLATFORM',
          name: `Plateforme ${i + 1}`,
          tagline:
            i % 3 === 1
              ? 'Une description volontairement très longue pour vérifier la coupure : elle présente la plateforme, ses usages, ses utilisateurs, ses écrans, ses rapports et tout ce qu’elle permet de faire au quotidien dans une entreprise.'
              : 'Gestion simple, en ligne et sur téléphone.',
          logo: null,
          preview: null,
          websiteUrl: i % 3 === 2 ? null : `https://plateforme-${i + 1}.exemple.test`,
        },
  );

const fresh = () => ({
  loggedIn: false,
  settings: { contact: { email: 'contact@exemple.test' } },
  /** Réseaux et WhatsApp du site public (aucun sauf si un test en pose). */
  publicExtras: {},
  profile: {
    id: 'a1',
    email: 'admin@exemple.test',
    name: null,
    avatarUrl: null,
    pendingEmail: null,
    totpEnabled: true,
    secondFactor: 'totp',
    lastLoginAt: null,
    passwordChangedAt: '2026-12-01T10:00:00.000Z',
    recoveryCodesLeft: 3,
  },
  /** Onglet Sécurité : application d'authentification exigée pour tous. */
  requireTotp: false,
  /** Propriétaire par défaut ; les tests passent en membre par /__test/member. */
  role: 'OWNER',
  permissions: [],
  accounts: [
    {
      id: 'a2',
      email: 'awa@exemple.test',
      name: 'Awa Camara',
      avatarUrl: null,
      role: 'MEMBER',
      permissions: ['requests', 'slots', 'reviews'],
      status: 'ACTIVE',
      totpEnabled: true,
      lastLoginAt: '2026-12-20T09:00:00.000Z',
      invitationExpires: null,
      createdAt: '2026-12-10T09:00:00.000Z',
    },
  ],
  /** Plateformes de l'accueil (une seule sauf si un test en pose d'autres). */
  products: [KALAN],
  /** Services de l'accueil (aucun sauf si un test en pose). */
  services: null,
  /** Créneaux de démo du back office (vides sauf si un test en pose). */
  slots: [],
  /** Blocs de l'accueil (les plateformes seules sauf si un test en pose d'autres). */
  sections: [{ key: 'products', title: null, subtitle: null }],
  /** Messages « Écrivez-nous » du back office. */
  messages: someMessages(),
  /** Demande avec e-mail, pour répondre depuis le back office. */
  request: someRequest(),
  /** Échange ouvert par le lien « bon-lien » de l'e-mail de réponse. */
  conversation: {
    kind: 'message',
    topic: 'PROJECT',
    fullName: 'Fanta Diallo',
    locale: 'fr',
    createdAt: '2026-12-20T09:00:00.000Z',
    expiresAt: '2027-01-19T09:00:00.000Z',
    original: 'Bonjour, nous voulons une application pour suivre nos livraisons à Conakry.',
    replies: [{ author: 'TEAM', content: 'Bonjour Fanta, merci ! Pouvez-vous nous dire combien de livreurs vous avez ?', createdAt: '2026-12-21T10:00:00.000Z' }],
  },
  /** Corps reçus, par « MÉTHODE /chemin ». */
  received: {},
});

function someMessages() {
  return [
    {
      id: 'm1',
      status: 'NEW',
      subject: 'PROJECT',
      fullName: 'Fanta Diallo',
      email: 'fanta@exemple.test',
      phone: '+224620000001',
      message: 'Bonjour, nous voulons une application pour suivre nos livraisons à Conakry. Pouvez-vous nous rappeler ?',
      locale: 'fr',
      createdAt: '2026-12-27T09:00:00.000Z',
      replyTokenExpiresAt: null,
      replies: [],
    },
    {
      id: 'm2',
      status: 'ANSWERED',
      subject: 'QUESTION',
      fullName: 'John Smith',
      email: 'john@exemple.test',
      phone: null,
      message: 'Hello, is Kalan École available in English?',
      locale: 'en',
      createdAt: '2026-12-20T09:00:00.000Z',
      replyTokenExpiresAt: '2027-01-19T09:00:00.000Z',
      replies: [
        { id: 'rp1', author: 'TEAM', content: 'Hello John, yes it is.', createdAt: '2026-12-20T11:00:00.000Z', admin: { email: 'admin@exemple.test' } },
      ],
    },
    {
      id: 'm3',
      status: 'ARCHIVED',
      subject: 'OTHER',
      fullName: 'Ancien contact',
      email: 'ancien@exemple.test',
      phone: null,
      message: 'Un vieux message rangé dans les archives.',
      locale: 'fr',
      createdAt: '2026-11-02T09:00:00.000Z',
      replyTokenExpiresAt: null,
      replies: [],
    },
  ];
}

function someRequest() {
  return {
    id: 'r1',
    reference: 'PT-2026-0042',
    type: 'QUOTE',
    status: 'NEW',
    channel: 'EMAIL',
    locale: 'fr',
    fullName: 'Ibrahima Sow',
    companyName: 'Sow Transport',
    email: 'ibrahima@exemple.test',
    phone: null,
    message: 'Il nous faut un site pour présenter nos services de transport.',
    answers: {},
    product: null,
    service: null,
    jobOffer: null,
    attachment: null,
    appointment: null,
    unreadReply: true,
    replyTokenExpiresAt: null,
    createdAt: '2026-12-26T09:00:00.000Z',
    updatedAt: '2026-12-26T09:00:00.000Z',
    notes: [],
    replies: [
      { id: 'rq1', author: 'TEAM', content: 'Bonjour Ibrahima, combien de pages souhaitez-vous ?', createdAt: '2026-12-26T10:00:00.000Z', admin: { email: 'admin@exemple.test' } },
      { id: 'rq2', author: 'VISITOR', content: 'Cinq pages environ, avec un formulaire de devis.', createdAt: '2026-12-27T08:00:00.000Z', admin: null },
    ],
    contact: { whatsapp: null, email: 'mailto:ibrahima@exemple.test' },
    _count: { notes: 0 },
  };
}
let state = fresh();

const today = new Date().toISOString().slice(0, 10);

/** Chiffres du tableau de bord, toujours les mêmes pour une durée donnée. */
function summary(days) {
  const dayOf = (i) => new Date(Date.now() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10);
  const visits = Array.from({ length: days }, (_, i) => ({ day: dayOf(i), views: 40 + ((i * 37) % 53) }));
  const requests = Array.from({ length: days }, (_, i) => ({ day: dayOf(i), count: i % 3 === 0 ? 2 : 1, won: i % 9 === 4 ? 1 : 0 }));
  const total = requests.reduce((n, d) => n + d.count, 0);
  const won = requests.reduce((n, d) => n + d.won, 0);
  const lost = 2;
  const buckets = days <= 7 ? days : Math.ceil(days / 7);
  return {
    period: { from: dayOf(0), to: today, days },
    previous: { from: dayOf(0), visits: Math.round(visits.reduce((n, d) => n + d.views, 0) * 0.85), requests: total - 3 },
    visits: { total: visits.reduce((n, d) => n + d.views, 0), byDay: visits, topPages: [{ path: '/', views: 120 }] },
    requests: {
      total,
      byType: { QUOTE: total - 4, DEMO: 4 },
      byStatus: { NEW: 5, IN_PROGRESS: total - 10 - won - lost > 0 ? total - 10 - won - lost : 1, QUOTE_SENT: 5, WON: won, LOST: lost },
      byService: [
        { serviceId: 's1', title: 'Site web', count: 12 },
        { serviceId: 's2', title: 'Application mobile', count: 8 },
        { serviceId: 'p1', title: 'Kalan École', count: 6 },
        { serviceId: 's3', title: 'Logiciel sur mesure', count: 3 },
        { serviceId: null, title: 'Sans service', count: 2 },
      ],
      won,
      lost,
      winRate: Math.round((won / (won + lost)) * 1000) / 10,
      conversionRate: 1.2,
      byDay: requests,
      firstResponse: {
        medianMinutes: 300,
        answered: total - 6,
        previousMedianMinutes: 420,
        trend: Array.from({ length: buckets }, (_, i) => ({ from: dayOf(i), minutes: 420 - i * 15 + (i % 2) * 40 })),
      },
    },
  };
}
const EMPTY_PAGE = { items: [], total: 0, page: 1, limit: 20 };

/** Texte dans la langue demandée, repli sur le français (comme l'API). */
const localize = (value, locale) => (value ? value[locale] || value.fr : null);
/** Ce que /auth/me renvoie : la personne connectée. */
const identity = () => {
  const { id, email, name, avatarUrl, recoveryCodesLeft } = state.profile;
  const secondFactor = state.role === 'OWNER' || state.requireTotp ? 'totp' : 'email';
  return { id, email, name, avatarUrl, role: state.role, permissions: state.permissions, secondFactor, recoveryCodesLeft };
};

function route(method, path, query, body) {
  const key = `${method} ${path}`;
  if (method !== 'GET') state.received[key] = body;

  // Contrôle par les tests
  if (key === 'POST /__test/reset') return [200, (state = fresh(), {})];
  if (key === 'GET /__test/state') return [200, state];
  if (key === 'POST /__test/login') return [200, (state.loggedIn = true, {})];
  if (key === 'POST /__test/products') {
    state.products = someProducts(Number(body?.count ?? 1));
    // Captures : ordinateur (1440 × 900) et, si demandé, téléphone (390 × 844).
    if (body?.preview) state.products[0] = { ...state.products[0], preview: shot(1440, 900), mobilePreview: body.mobile ? shot(390, 844) : null };
    return [200, {}];
  }
  // Réseaux sociaux, téléphone et WhatsApp du pied de page.
  if (key === 'POST /__test/public-extras') {
    state.publicExtras = { socials: body?.socials, whatsapp: body?.whatsapp };
    if (body?.phone) state.settings.contact = { ...state.settings.contact, phone: body.phone };
    return [200, {}];
  }
  if (key === 'POST /__test/services') return [200, (state.services = someServices(Number(body?.count ?? 0)), {})];
  if (key === 'POST /__test/slots') return [200, (state.slots = body ?? [], {})];
  if (key === 'POST /__test/sections') return [200, (state.sections = body ?? [], {})];
  if (key === 'POST /__test/no-codes') return [200, (state.profile.recoveryCodesLeft = 0, {})];
  if (key === 'POST /__test/member') {
    Object.assign(state, { role: 'MEMBER', permissions: body?.permissions ?? [] });
    Object.assign(state.profile, { totpEnabled: false, secondFactor: 'email' });
    return [200, {}];
  }

  // Site public
  if (key === 'GET /api/public/settings')
    return [
      200,
      {
        contact: state.settings.contact ?? {},
        whatsapp: state.publicExtras.whatsapp ?? {},
        socials: state.publicExtras.socials ?? {},
        images: {},
        logo: publicLogo(),
        platforms: state.products.map(({ slug, name }) => ({ slug, name })),
      },
    ];
  if (method === 'GET' && path.startsWith('/api/public/products/')) {
    const product = state.products.find((p) => p.slug === path.split('/').pop());
    if (!product) return [404, { message: 'Application introuvable.' }];
    return [
      200,
      {
        ...product,
        description: 'La plateforme suit chaque élève.\nElle prépare aussi les bulletins.',
        // Trois captures : une haute (page entière) et deux à l'écran.
        screenshots: [shot(1440, 2700), shot(1440, 900), shot(1280, 800)],
        updatedAt: '2026-12-20T09:00:00.000Z',
      },
    ];
  }
  if (key === 'GET /api/public/home')
    return [
      200,
      {
        locale: query.get('locale') === 'en' ? 'en' : 'fr',
        settings: { contact: state.settings.contact ?? {}, whatsapp: {}, socials: {}, hero: { headline: null, subheadline: null }, images: {} },
        sections: state.sections,
        keyFigures: null,
        products: state.products,
        services: state.services,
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
  if (key === 'POST /api/public/messages') return [201, { status: 'received' }];
  // Lien de l'e-mail de réponse : seul « bon-lien » est valable.
  const conversation = path.match(/^\/api\/public\/conversations\/([^/]+)(\/replies)?$/);
  if (conversation) {
    if (conversation[1] !== 'bon-lien') return [404, { statusCode: 404, message: 'Ce lien n’est plus valable. Écrivez-nous depuis le site.' }];
    if (method === 'GET' && !conversation[2]) return [200, state.conversation];
    if (method === 'POST' && conversation[2]) {
      state.conversation.replies.push({ author: 'VISITOR', content: body?.content, createdAt: new Date().toISOString() });
      return [201, { status: 'received' }];
    }
  }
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
  // Une adresse qui commence par « membre » : administrateur invité, code par e-mail.
  if (key === 'POST /api/auth/login') return [200, { next: String(body?.email).startsWith('membre') ? 'email_code' : 'totp' }];
  if (key === 'POST /api/auth/email-code') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou déjà utilisé.' }];
    Object.assign(state, { loggedIn: true, role: 'MEMBER', permissions: ['requests'] });
    Object.assign(state.profile, { totpEnabled: false, secondFactor: 'email' });
    return [200, identity()];
  }
  if (key === 'POST /api/auth/email-code/resend') return [204, (state.resent = (state.resent ?? 0) + 1, null)];
  if (key === 'POST /api/auth/totp') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    state.loggedIn = true;
    return [200, identity()];
  }
  if (key === 'POST /api/auth/totp/recovery') {
    if (String(body?.code).toUpperCase().replace(/[\s-]/g, '') !== RECOVERY_CODE.replace('-', ''))
      return [401, { statusCode: 401, message: 'Code incorrect ou déjà utilisé.' }];
    state.loggedIn = true;
    state.profile.recoveryCodesLeft = Math.max(0, state.profile.recoveryCodesLeft - 1);
    return [200, identity()];
  }
  if (key === 'POST /api/admin/recovery-codes') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou déjà utilisé.' }];
    state.profile.recoveryCodesLeft = 10;
    return [200, { codes: Array.from({ length: 10 }, (_, i) => `TEST${i}-CODE${i}`) }];
  }
  if (key === 'POST /api/auth/logout') return [204, (state.loggedIn = false, null)];
  // Mot de passe oublié : la demande répond toujours 204. Liens valables :
  // « bon-lien » (membre, sans code) et « lien-code » (compte à application).
  if (key === 'POST /api/auth/password-reset/request') return [204, null];
  if (key === 'GET /api/auth/password-reset') {
    const t = query.get('token');
    if (t === 'bon-lien') return [200, { email: 'awa@exemple.test', needsCode: false }];
    if (t === 'lien-code') return [200, { email: 'proprio@exemple.test', needsCode: true }];
    return [404, { statusCode: 404, message: 'Ce lien a expiré ou a déjà servi.' }];
  }
  if (key === 'POST /api/auth/password-reset') {
    if (body?.token === 'lien-code' && body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou déjà utilisé.' }];
    return body?.token === 'bon-lien' || body?.token === 'lien-code'
      ? [200, { loginPath: '/espace-tests-e2e/connexion', email: 'awa@exemple.test' }]
      : [400, { statusCode: 400, message: 'Ce lien a expiré ou a déjà servi.' }];
  }
  // Invitation : seul le jeton « bon-jeton » est valable.
  if (key === 'GET /api/auth/invitation')
    return query.get('token') === 'bon-jeton'
      ? [200, { email: 'nouveau@exemple.test', name: 'Moussa' }]
      : [404, { statusCode: 404, message: 'Ce lien d’invitation ne marche plus.' }];
  if (key === 'POST /api/auth/invitation')
    return body?.token === 'bon-jeton'
      ? [200, { loginPath: '/espace-tests-e2e/connexion', email: 'nouveau@exemple.test' }]
      : [400, { statusCode: 400, message: 'Ce lien d’invitation ne marche plus.' }];

  // Back office
  if (path.startsWith('/api/admin/') && !state.loggedIn) return [401, { message: 'Connectez-vous.' }];
  // Comptes et journal : propriétaire seul (comme l'API).
  if ((path.startsWith('/api/admin/accounts') || path === '/api/admin/audit-logs' || path === '/api/admin/security') && state.role !== 'OWNER')
    return [403, { statusCode: 403, message: 'Vous n’avez pas accès à cette rubrique.' }];
  if (key === 'GET /api/admin/security') return [200, { requireTotp: state.requireTotp }];
  if (key === 'PUT /api/admin/security') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    return [200, { requireTotp: (state.requireTotp = Boolean(body.requireTotp)) }];
  }
  if (key === 'GET /api/admin/accounts')
    return [200, [{ ...identity(), status: 'ACTIVE', totpEnabled: true, lastLoginAt: null, invitationExpires: null, createdAt: '2026-12-01T09:00:00.000Z' }, ...state.accounts]];
  if (key === 'POST /api/admin/accounts') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    const account = {
      id: `a${state.accounts.length + 2}`,
      email: body.email,
      name: body.name ?? null,
      avatarUrl: null,
      role: 'MEMBER',
      permissions: body.permissions,
      status: 'INVITED',
      totpEnabled: false,
      lastLoginAt: null,
      invitationExpires: new Date(Date.now() + 48 * 3600_000).toISOString(),
      createdAt: new Date().toISOString(),
    };
    state.accounts.push(account);
    return [201, account];
  }
  const account = path.match(/^\/api\/admin\/accounts\/([a-z0-9]+)(?:\/([a-z-]+))?$/);
  if (account) {
    const target = state.accounts.find((a) => a.id === account[1]);
    if (!target) return [404, { statusCode: 404, message: 'Compte introuvable.' }];
    if (method === 'PATCH' && account[2] === 'permissions') return [200, Object.assign(target, { permissions: body.permissions })];
    if (method === 'POST' && account[2] === 'disable') return [201, Object.assign(target, { status: 'DISABLED' })];
    if (method === 'POST' && account[2] === 'enable') return [201, Object.assign(target, { status: 'ACTIVE' })];
    if (method === 'POST' && account[2] === 'invitation') return [201, target];
    if (method === 'POST' && path.endsWith('/totp-reset')) {
      if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
      return [200, Object.assign(target, { totpEnabled: false })];
    }
    if (method === 'DELETE' && !account[2]) return [204, (state.accounts = state.accounts.filter((a) => a !== target), null)];
  }
  if (key === 'GET /api/admin/audit-logs')
    return [
      200,
      {
        items: [
          { id: 'l1', action: 'service.create', entity: 'service', entityId: 'x', details: null, ipAddress: null, createdAt: new Date().toISOString(), admin: { email: 'awa@exemple.test', name: 'Awa Camara' } },
          { id: 'l2', action: 'admin.account.invited', entity: 'admin', entityId: 'a2', details: { email: 'awa@exemple.test' }, ipAddress: null, createdAt: new Date().toISOString(), admin: { email: 'admin@exemple.test', name: null } },
        ],
        total: 2,
      },
    ];
  // Messages « Écrivez-nous » : droit « messages », suppression par le propriétaire.
  if (path.startsWith('/api/admin/messages') && state.role !== 'OWNER' && !state.permissions.includes('messages'))
    return [403, { statusCode: 403, message: 'Vous n’avez pas accès à cette rubrique.' }];
  if (key === 'GET /api/admin/messages') {
    const status = query.get('status');
    const qq = (query.get('q') ?? '').toLowerCase();
    const items = state.messages
      .filter((m) => (status ? m.status === status : m.status !== 'ARCHIVED'))
      .filter((m) => !qq || `${m.fullName} ${m.email} ${m.message}`.toLowerCase().includes(qq))
      .map(({ replies, ...m }) => ({ ...m, _count: { replies: replies.length } }));
    const unread = state.messages.filter((m) => m.status === 'NEW').length;
    return [200, { items, total: items.length, unread, page: 1, limit: Number(query.get('limit') ?? 25) }];
  }
  const message = path.match(/^\/api\/admin\/messages\/([a-z0-9]+)(?:\/([a-z]+))?$/);
  if (message) {
    const target = state.messages.find((m) => m.id === message[1]);
    if (!target) return [404, { statusCode: 404, message: 'Message introuvable.' }];
    if (method === 'GET' && !message[2]) {
      if (target.status === 'NEW') target.status = 'READ';
      return [200, target];
    }
    if (method === 'PATCH' && message[2] === 'status') return [200, Object.assign(target, { status: body.status })];
    if (method === 'POST' && message[2] === 'replies') {
      const reply = { id: `rp${Date.now()}`, author: 'TEAM', content: body.content, createdAt: new Date().toISOString(), admin: { email: state.profile.email } };
      target.replies.push(reply);
      Object.assign(target, { status: 'ANSWERED', replyTokenExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString() });
      return [201, reply];
    }
    if (method === 'DELETE' && !message[2]) {
      if (state.role !== 'OWNER') return [403, { statusCode: 403, message: 'Réservé au propriétaire du compte.' }];
      return [204, (state.messages = state.messages.filter((m) => m !== target), null)];
    }
  }
  // Demande « r1 » : liste, détail et réponse par e-mail.
  if (key === 'GET /api/admin/requests') {
    const { notes, replies, contact, ...summary } = state.request;
    return [200, { items: [summary], total: 1, page: 1, limit: 25 }];
  }
  if (key === 'GET /api/admin/requests/r1') {
    const shown = structuredClone(state.request);
    state.request.unreadReply = false;
    return [200, shown];
  }
  if (key === 'POST /api/admin/requests/r1/replies') {
    const reply = { id: `rq${Date.now()}`, author: 'TEAM', content: body.content, createdAt: new Date().toISOString(), admin: { email: state.profile.email } };
    state.request.replies.push(reply);
    Object.assign(state.request, { status: 'IN_PROGRESS', replyTokenExpiresAt: new Date(Date.now() + 30 * 86400_000).toISOString() });
    return [201, reply];
  }
  if (key === 'GET /api/admin/settings') return [200, state.settings];
  if (key === 'GET /api/admin/brand') return [200, { logo: state.settings.brand?.logo ? LOGO_MEDIA : null }];
  if (key === 'GET /api/admin/media') return [200, query.get('page') === '1' || !query.get('page') ? [LOGO_MEDIA] : []];
  if (key === 'GET /api/admin/profile') return [200, state.profile];
  if (key === 'PATCH /api/admin/profile') return [200, Object.assign(state.profile, { name: body?.name?.trim() || null })];
  if (key === 'POST /api/admin/profile/avatar') return [201, Object.assign(state.profile, { avatarUrl: '/favicon.ico' })];
  if (key === 'DELETE /api/admin/profile/avatar') return [200, Object.assign(state.profile, { avatarUrl: null })];
  if (key === 'POST /api/admin/profile/email') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou expiré.' }];
    return [201, Object.assign(state.profile, { pendingEmail: body.newEmail })];
  }
  if (key === 'POST /api/admin/profile/code') {
    if (state.role === 'OWNER')
      return [403, { statusCode: 403, message: 'Votre compte utilise le code de l’application d’authentification.' }];
    return [204, (state.codesSent = (state.codesSent ?? 0) + 1, null)];
  }
  if (key === 'PATCH /api/admin/password') {
    if (body?.code !== CODE) return [401, { statusCode: 401, message: 'Code incorrect ou déjà utilisé.' }];
    return [204, null];
  }
  if (key === 'DELETE /api/admin/profile/email') return [200, Object.assign(state.profile, { pendingEmail: null })];
  if (key === 'GET /api/admin/sessions')
    return [200, [{ id: 's1', current: true, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/130', ipAddress: null, lastUsedAt: new Date().toISOString() }]];
  const setting = path.match(/^\/api\/admin\/settings\/([a-z_]+)$/);
  if (method === 'PUT' && setting) return [200, (state.settings[setting[1]] = body)];
  if (key === 'GET /api/admin/analytics/summary') return [200, summary(Number(query.get('days') ?? 30))];
  if (key === 'GET /api/admin/demo-slots') return [200, state.slots];
  if (key === 'GET /api/admin/home-sections') return [200, [{ key: 'services', isVisible: true, title: null, subtitle: null }, { key: 'faq', isVisible: false, title: null, subtitle: null }]];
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
    if (url.pathname.startsWith('/api/uploads/')) {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(UPLOAD);
      return;
    }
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
