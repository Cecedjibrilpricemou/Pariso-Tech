import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsUrl,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MinLength,
  Max,
  Min,
  validateSync,
} from 'class-validator';

export const NODE_ENVS = ['development', 'production', 'test'] as const;
export type NodeEnv = (typeof NODE_ENVS)[number];

const toBoolean = ({ value }: { value: unknown }) => {
  if (typeof value === 'boolean') return value;
  if (typeof value !== 'string' || value === '') return undefined;
  return ['true', '1', 'yes'].includes(value.toLowerCase());
};

/**
 * Variables d'environnement de l'API, vérifiées au démarrage :
 * une valeur absente ou invalide arrête l'API avec un message clair.
 */
export class EnvironmentVariables {
  @IsIn(NODE_ENVS)
  NODE_ENV: NodeEnv = 'development';

  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3001;

  @IsString()
  @Matches(/^postgres(ql)?:\/\//, {
    message: 'DATABASE_URL doit commencer par postgresql://',
  })
  DATABASE_URL: string;

  /** Origines autorisées à appeler l'API depuis un navigateur, séparées par des virgules. */
  @IsString()
  CORS_ORIGINS = 'http://localhost:3000';

  /** Documentation Swagger sur /api/docs. Désactivée par défaut en production. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  SWAGGER_ENABLED?: boolean;

  /** À activer derrière Caddy, pour lire la vraie adresse IP des visiteurs. */
  @Transform(toBoolean)
  @IsBoolean()
  TRUST_PROXY = false;

  /** Signe les jetons temporaires de la connexion en deux étapes. */
  @IsString()
  @MinLength(32, { message: 'JWT_SECRET doit contenir au moins 32 caractères' })
  JWT_SECRET: string;

  /** Clé AES-256 (32 octets en base64) qui chiffre la clé 2FA en base. */
  @IsString()
  @Matches(/^[A-Za-z0-9+/]{43}=$/, {
    message:
      'TOTP_ENCRYPTION_KEY doit faire 32 octets en base64 (openssl rand -base64 32)',
  })
  TOTP_ENCRYPTION_KEY: string;

  /** Dossier des fichiers envoyés (images). Monté sur un volume en production. */
  @IsString()
  UPLOADS_DIR = 'storage/uploads';

  /** Limite globale de requêtes par minute et par adresse IP. */
  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : Number(value),
  )
  @IsInt()
  @Min(10)
  THROTTLE_LIMIT = 120;

  /** Cookies en HTTPS uniquement. Activé par défaut en production. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  COOKIE_SECURE?: boolean;

  /** Adresse publique du site, pour les liens des e-mails. */
  @IsUrl({ require_tld: false, require_protocol: true })
  PUBLIC_SITE_URL = 'http://localhost:3000';

  /** Lien direct vers le back office dans les alertes (optionnel). */
  @IsOptional()
  @IsUrl({ require_tld: false, require_protocol: true })
  BACKOFFICE_URL?: string;

  /** Clé secrète Cloudflare Turnstile (anti-robots). Vide : contrôle désactivé. */
  @IsOptional()
  @IsString()
  TURNSTILE_SECRET?: string;

  /** Serveur d'envoi des e-mails. Vide : les e-mails sont seulement journalisés. */
  @IsOptional()
  @IsString()
  SMTP_HOST?: string;

  @Transform(({ value }) =>
    value === undefined || value === '' ? undefined : Number(value),
  )
  @IsInt()
  @Min(1)
  @Max(65535)
  SMTP_PORT = 587;

  /** true pour le port 465 (TLS direct), false pour 587 (STARTTLS). */
  @Transform(toBoolean)
  @IsBoolean()
  SMTP_SECURE = false;

  @IsOptional()
  @IsString()
  SMTP_USER?: string;

  @IsOptional()
  @IsString()
  SMTP_PASSWORD?: string;

  /** Expéditeur des e-mails. @example Pariso Tech <no-reply@pariso.tech> */
  @IsString()
  MAIL_FROM = 'Pariso Tech <no-reply@localhost>';

  /** Adresse qui reçoit l'alerte de chaque nouvelle demande. */
  @IsOptional()
  @IsEmail()
  ALERT_EMAIL?: string;
}

/** Variables sans lesquelles la production perdrait des demandes ou des alertes. */
const REQUIRED_IN_PRODUCTION = [
  'SMTP_HOST',
  'ALERT_EMAIL',
  'TURNSTILE_SECRET',
] as const;

export function validateEnv(
  config: Record<string, unknown>,
): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, {
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map(
        (e) =>
          `  - ${e.property} : ${Object.values(e.constraints ?? {}).join(', ')}`,
      )
      .join('\n');
    throw new Error(
      `Configuration invalide, vérifiez le fichier .env :\n${details}`,
    );
  }
  if (env.NODE_ENV === 'production') {
    const missing = REQUIRED_IN_PRODUCTION.filter((key) => !env[key]);
    if (missing.length > 0) {
      throw new Error(
        `Configuration invalide, vérifiez le fichier .env :\n${missing
          .map((key) => `  - ${key} : obligatoire en production`)
          .join('\n')}`,
      );
    }
  }
  env.SWAGGER_ENABLED ??= env.NODE_ENV !== 'production';
  env.COOKIE_SECURE ??= env.NODE_ENV === 'production';
  return env;
}
