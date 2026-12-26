/** Journal d'activité : phrases en français pour les actions enregistrées par l'API. */

const FIXED: Record<string, string> = {
  'auth.login.success': 's’est connecté',
  'auth.login.failed': 'a raté une connexion',
  'auth.locked': 'a été bloqué après trop d’essais',
  'auth.logout': 's’est déconnecté',
  'auth.totp.enabled': 'a activé la vérification en deux étapes',
  'auth.recovery_code.used': 's’est connecté avec un code de secours',
  'auth.email_code.resent': 'a demandé un nouveau code de connexion par e-mail',
  'auth.email_code.sent': 'a demandé un code de confirmation par e-mail',
  'admin.recovery_codes.generated': 'a créé des codes de secours',
  'admin.profile.updated': 'a modifié son nom',
  'admin.avatar.updated': 'a changé sa photo',
  'admin.avatar.removed': 'a retiré sa photo',
  'admin.email.change_requested': 'a demandé à changer son e-mail',
  'admin.email.changed': 'a changé son e-mail',
  'admin.password.changed': 'a changé son mot de passe',
  'admin.session.revoked': 'a déconnecté un appareil',
  'admin.sessions.revoked': 'a déconnecté ses autres appareils',
  'admin.account.invited': 'a invité un administrateur',
  'admin.account.invitation_resent': 'a renvoyé une invitation',
  'admin.account.invitation_accepted': 'a accepté son invitation',
  'admin.account.invitation_cancelled': 'a annulé une invitation',
  'admin.account.permissions_updated': 'a modifié les droits d’un administrateur',
  'admin.account.disabled': 'a bloqué un administrateur',
  'admin.account.enabled': 'a débloqué un administrateur',
  'admin.account.deleted': 'a supprimé un administrateur',
  'request.status': 'a changé le statut d’une demande',
  'request.note.create': 'a ajouté une note à une demande',
  'request.note.delete': 'a supprimé une note d’une demande',
  'request.attachment.download': 'a téléchargé une pièce jointe',
  'demo_slot.create': 'a ouvert un créneau de démo',
  'demo_slot.create_many': 'a ouvert des créneaux de démo',
  'demo_slot.delete': 'a supprimé un créneau de démo',
  'appointment.booked': 'a reprogrammé une démo',
  'appointment.cancelled': 'a annulé une démo',
  'appointment.done': 'a marqué une démo comme faite',
  'review.published': 'a publié un avis',
  'review.pending': 'a remis un avis en attente',
  'review.rejected': 'a refusé un avis',
  'review.delete': 'a supprimé un avis',
  'home_section.update': 'a modifié un bloc de la page d’accueil',
  'home_section.reorder': 'a changé l’ordre des blocs de l’accueil',
  'setting.update': 'a modifié un réglage du site',
};

const ENTITIES: Record<string, string> = {
  product: 'une plateforme',
  service: 'un service',
  project: 'une réalisation',
  testimonial: 'un témoignage',
  partner: 'un partenaire',
  key_figure: 'un chiffre clé',
  company_value: 'une valeur',
  faq: 'une question',
  post: 'une actualité',
  job_offer: 'une offre d’emploi',
  media: 'une image',
};

const VERBS: Record<string, string> = {
  create: 'a ajouté',
  update: 'a modifié',
  delete: 'a supprimé',
};

/** Changement d'ordre : « a réordonné les services ». */
const PLURALS: Record<string, string> = {
  product: 'les plateformes',
  service: 'les services',
  project: 'les réalisations',
  testimonial: 'les témoignages',
  partner: 'les partenaires',
  key_figure: 'les chiffres clés',
  company_value: 'les valeurs',
  faq: 'les questions',
};

/** « a ajouté un service », « s’est connecté »… ; l'action brute si elle est inconnue. */
export function auditLabel(action: string): string {
  if (FIXED[action]) return tr(FIXED[action]);
  const [entity, verb] = action.split('.');
  if (entity && verb === 'reorder' && PLURALS[entity]) return `${tr('a réordonné')} ${tr(PLURALS[entity])}`;
  if (entity && verb && ENTITIES[entity] && VERBS[verb]) return `${tr(VERBS[verb])} ${tr(ENTITIES[entity])}`;
  return action;
}

/** Précision utile tirée des détails (e-mail du compte visé, raison d'un échec). */
export function auditDetail(details: Record<string, unknown> | null): string {
  if (!details) return '';
  if (typeof details.email === 'string') return details.email;
  if (details.reason === 'disabled') return tr('compte bloqué');
  if (details.reason === 'wrong_password') return tr('mot de passe incorrect');
  if (details.reason === 'wrong_totp' || details.reason === 'wrong_totp_setup' || details.reason === 'wrong_email_code')
    return tr('code incorrect');
  if (details.reason === 'unknown_email') return tr('adresse inconnue');
  return '';
}
