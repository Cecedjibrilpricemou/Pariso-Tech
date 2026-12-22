/**
 * Textes par défaut de la page « Mentions légales et confidentialité »,
 * affichés tant que le back office n'a rien saisi. Ils décrivent ce que le
 * site fait réellement : à mettre à jour si le site change (nouveau
 * formulaire, outil de mesure, service extérieur…).
 */
export interface LegalContext {
  email?: string;
  phone?: string;
  address?: string;
  /** Adresse de la page « Faire une demande » dans la langue affichée. */
  requestPath: string;
  /** Vérification anti-robots Cloudflare Turnstile active. */
  antiBot: boolean;
}

/** Retire les caractères qui changeraient la mise en forme Markdown. */
const plain = (value: string) => value.replace(/[\\`*_[\]<>#|]/g, ' ').trim();

function contactLines(c: LegalContext, labels: { email: string; phone: string; address: string }) {
  return [
    c.email && `- ${labels.email} : ${plain(c.email)}`,
    c.phone && `- ${labels.phone} : ${plain(c.phone)}`,
    c.address && `- ${labels.address} : ${plain(c.address).replace(/\s*\n\s*/g, ', ')}`,
  ].filter(Boolean);
}

export function defaultNotice(locale: string, c: LegalContext): string {
  if (locale === 'en') {
    const lines = contactLines(c, { email: 'Email', phone: 'Phone', address: 'Address' });
    return [
      '### Publisher',
      'This website is published by Pariso Tech.',
      ...(lines.length ? [lines.join('\n')] : [`To contact us, use the [request page](${c.requestPath}).`]),
      '### Intellectual property',
      'The texts on this site belong to Pariso Tech. Partner and client logos belong to their owners. Some photos come from Pexels, under its free licence.',
    ].join('\n\n');
  }
  const lignes = contactLines(c, { email: 'E-mail', phone: 'Téléphone', address: 'Adresse' });
  return [
    '### Éditeur',
    'Ce site est édité par Pariso Tech.',
    ...(lignes.length ? [lignes.join('\n')] : [`Pour nous joindre, passez par la page [Faire une demande](${c.requestPath}).`]),
    '### Propriété intellectuelle',
    'Les textes de ce site appartiennent à Pariso Tech. Les logos des partenaires et des clients appartiennent à leurs titulaires. Certaines photos viennent de Pexels, sous sa licence libre.',
  ].join('\n\n');
}

export function defaultPrivacy(locale: string, c: LegalContext): string {
  const email = c.email ? plain(c.email) : '';
  if (locale === 'en') {
    return [
      '### What we receive',
      [
        '- **Request form**: your name, your company (optional), your email address or phone number, the reply channel you choose and your message. For a job application, your CV.',
        '- **Reviews**: the name you display, your rating and your comment. A review is published only after it has been checked.',
        '- **Visit statistics**: only the address of the page viewed and its language, counted per day. No cookie, no visitor ID, and your IP address is not recorded.',
      ].join('\n'),
      '### What it is used for',
      'Your information is only used to handle your request and to reply through the channel you chose (WhatsApp or email).',
      '### Who can see it',
      'The Pariso Tech team, from its administration area, which is protected by a 6-digit code at each sign-in. CVs are private files and are never published on the site.',
      '### Outside services',
      [
        c.antiBot &&
          '- The forms are protected against robots by Cloudflare Turnstile: Cloudflare receives technical information about your browser for this check.',
        '- YouTube and Vimeo videos load only when you press play.',
        '- If you choose WhatsApp, our conversation goes through WhatsApp.',
      ]
        .filter(Boolean)
        .join('\n'),
      'The site itself does not set any cookie.',
      '### Your rights',
      email
        ? `You can ask to see, correct or delete your information: write to ${email}.`
        : `You can ask to see, correct or delete your information through the [request page](${c.requestPath}).`,
    ].join('\n\n');
  }
  return [
    '### Ce que nous recevons',
    [
      '- **Formulaire de demande** : votre nom, votre entreprise (facultatif), votre e-mail ou votre téléphone, le canal de réponse choisi et votre message. Pour une candidature, votre CV.',
      '- **Avis** : le nom affiché, votre note et votre commentaire. Un avis n’est publié qu’après vérification.',
      '- **Mesure des visites** : seulement l’adresse de la page vue et sa langue, comptées par jour. Ni cookie, ni identifiant de visiteur, et votre adresse IP n’est pas enregistrée.',
    ].join('\n'),
    '### À quoi elles servent',
    'Vos informations servent uniquement à traiter votre demande et à vous répondre par le canal choisi (WhatsApp ou e-mail).',
    '### Qui y a accès',
    'L’équipe Pariso Tech, depuis son espace d’administration protégé par un code à 6 chiffres à chaque connexion. Les CV sont des fichiers privés, jamais publiés sur le site.',
    '### Services extérieurs',
    [
      c.antiBot &&
        '- Les formulaires sont protégés contre les robots par Cloudflare Turnstile : Cloudflare reçoit des informations techniques sur votre navigateur pour cette vérification.',
      '- Les vidéos YouTube et Vimeo ne se chargent que si vous lancez la lecture.',
      '- Si vous choisissez WhatsApp, l’échange passe par WhatsApp.',
    ]
      .filter(Boolean)
      .join('\n'),
    'Le site lui-même ne dépose aucun cookie.',
    '### Vos droits',
    email
      ? `Vous pouvez demander à consulter, corriger ou supprimer vos informations : écrivez-nous à ${email}.`
      : `Vous pouvez demander à consulter, corriger ou supprimer vos informations en passant par la page [Faire une demande](${c.requestPath}).`,
  ].join('\n\n');
}
