/**
 * Référence courte d'une demande, communiquée au visiteur.
 * Les identifiants sont des UUID v7 : leur début est l'horodatage, identique
 * pour les demandes reçues à quelques secondes d'écart. La fin est aléatoire.
 */
export const requestReference = (id: string) =>
  id.replaceAll('-', '').slice(-8).toUpperCase();
