/** Réponses de l'API du back office (/api/admin/…). */

import type { HomeSectionKey } from './site';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

type Translated = { fr?: string; en?: string } | null;

export type RequestStatus = 'NEW' | 'IN_PROGRESS' | 'QUOTE_SENT' | 'WON' | 'LOST';
export type AppointmentStatus = 'BOOKED' | 'CANCELLED' | 'DONE';

export interface AdminRequestSummary {
  id: string;
  reference: string;
  type: string;
  status: RequestStatus;
  fullName: string;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  channel: 'WHATSAPP' | 'EMAIL';
  message: string | null;
  createdAt: string;
  service: { id: string; title: Translated } | null;
  product: { id: string; name: string } | null;
  appointment: { status: AppointmentStatus; slot: { startsAt: string; endsAt: string } } | null;
  /** L'internaute a répondu depuis son lien et personne n'a encore lu. */
  unreadReply?: boolean;
  _count: { notes: number };
}

/** Échange d'une conversation par e-mail (message ou demande). */
export interface AdminReply {
  id: string;
  author: 'TEAM' | 'VISITOR';
  content: string;
  createdAt: string;
  admin: { email: string } | null;
}

export type MessageStatus = 'NEW' | 'READ' | 'ANSWERED' | 'ARCHIVED';
export type MessageSubject = 'QUESTION' | 'PROJECT' | 'PARTNERSHIP' | 'OTHER';

/** Message « Écrivez-nous » de l'accueil. */
export interface AdminMessage {
  id: string;
  status: MessageStatus;
  subject: MessageSubject;
  fullName: string;
  email: string;
  phone: string | null;
  message: string;
  locale: string;
  createdAt: string;
  replyTokenExpiresAt: string | null;
  _count?: { replies: number };
}

export interface AdminMessageDetail extends AdminMessage {
  replies: AdminReply[];
}

export interface AdminRequestNote {
  id: string;
  content: string;
  createdAt: string;
  admin: { email: string } | null;
}

export interface AdminRequestDetail extends Omit<AdminRequestSummary, '_count'> {
  answers: Record<string, string> | null;
  locale: string;
  jobOffer: { id: string; title: Translated } | null;
  attachment: { id: string; originalName: string; sizeBytes: number } | null;
  notes: AdminRequestNote[];
  replies: AdminReply[];
  replyTokenExpiresAt: string | null;
  contact: { whatsapp: string | null; email: string | null };
}

export interface AdminSlot {
  id: string;
  startsAt: string;
  endsAt: string;
  appointment: {
    status: AppointmentStatus;
    /** Rappel envoyé au client la veille de la démo. */
    reminderSentAt?: string | null;
    request: { id: string; fullName: string; companyName: string | null };
  } | null;
}

export type ReviewStatus = 'PENDING' | 'PUBLISHED' | 'REJECTED';

export interface AdminReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  locale: string;
  status: ReviewStatus;
  moderatedAt: string | null;
  createdAt: string;
}

export interface AnalyticsSummary {
  period: { from: string; to: string; days: number };
  /** Mêmes compteurs sur la période précédente, de même durée. */
  previous: { from: string; visits: number; requests: number };
  visits: {
    total: number;
    byDay: { day: string; views: number }[];
    topPages: { path: string; views: number }[];
  };
  requests: {
    total: number;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
    byService: { serviceId: string | null; title: string; count: number }[];
    won: number;
    lost: number;
    winRate: number | null;
    conversionRate: number | null;
    /** Demandes reçues et gagnées, jour par jour. */
    byDay: { day: string; count: number; won: number }[];
    /** Première réponse envoyée depuis le back office, en minutes. */
    firstResponse: {
      medianMinutes: number | null;
      answered: number;
      previousMedianMinutes: number | null;
      trend: { from: string; minutes: number | null }[];
    };
  };
}

export interface AdminSession {
  id: string;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}

/** Compte du back office, vu par le propriétaire (page Administrateurs). */
export interface AdminAccount {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  role: 'OWNER' | 'MEMBER';
  permissions: string[];
  /** ACTIVE : compte utilisé ; INVITED : lien pas encore ouvert ; DISABLED : bloqué. */
  status: 'ACTIVE' | 'INVITED' | 'DISABLED';
  totpEnabled: boolean;
  lastLoginAt: string | null;
  invitationExpires: string | null;
  createdAt: string;
}

/** Ligne du journal d'activité. */
export interface AuditLogEntry {
  id: string;
  action: string;
  entity: string | null;
  entityId: string | null;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  admin: { email: string; name: string | null } | null;
}

// ─────────────────────────── Contenus du site ───────────────────────────

/** Texte bilingue tel qu'il est stocké : le français est obligatoire. */
export interface Localized {
  fr: string;
  en?: string;
}

/** Image de la médiathèque, telle que l'API d'administration la renvoie. */
export interface AdminMedia {
  id: string;
  variants: { width: number; height: number; file: string }[] | null;
  alt: Localized | null;
  width: number | null;
  height: number | null;
  originalName?: string;
  sizeBytes?: number;
  createdAt?: string;
}

/** Élément d'une collection (plateforme, service, actualité…) : champs variables. */
export type ContentItem = { id: string; updatedAt?: string; createdAt?: string } & Record<string, unknown>;

export interface AdminHomeSection {
  key: HomeSectionKey;
  position: number;
  isVisible: boolean;
  title: Localized | null;
  subtitle: Localized | null;
}

export interface AdminSettings {
  hero?: { headline?: Localized; subheadline?: Localized };
  contact?: { email?: string; phone?: string; address?: string };
  whatsapp?: { number?: string };
  socials?: Partial<Record<'facebook' | 'linkedin' | 'instagram' | 'x' | 'youtube' | 'tiktok', string>>;
  legal?: { notice?: Localized; privacy?: Localized };
  notifications?: { alertEmail?: string; replyTo?: string };
}
