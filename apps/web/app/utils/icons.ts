import {
  ChartColumn,
  Cloud,
  Code,
  CreditCard,
  Database,
  Globe,
  GraduationCap,
  Handshake,
  Headset,
  Heart,
  Lightbulb,
  Lock,
  Palette,
  Rocket,
  Server,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Stethoscope,
  Target,
  Users,
  Wallet,
} from '@lucide/vue';

/**
 * Icônes proposées pour les services et les valeurs. Le back office enregistre
 * le nom (clé) ; un nom inconnu n'affiche pas d'icône.
 */
export const ICONS = {
  code: Code,
  mobile: Smartphone,
  web: Globe,
  security: ShieldCheck,
  payment: Wallet,
  card: CreditCard,
  server: Server,
  cloud: Cloud,
  data: Database,
  chart: ChartColumn,
  design: Palette,
  support: Headset,
  team: Users,
  partnership: Handshake,
  idea: Lightbulb,
  launch: Rocket,
  care: Heart,
  goal: Target,
  education: GraduationCap,
  health: Stethoscope,
  privacy: Lock,
  quality: Sparkles,
} as const;

export type IconName = keyof typeof ICONS;

export const iconFor = (name: string | null | undefined) =>
  name && name in ICONS ? ICONS[name as IconName] : null;
