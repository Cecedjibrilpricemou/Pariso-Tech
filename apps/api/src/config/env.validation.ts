import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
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
}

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
  env.SWAGGER_ENABLED ??= env.NODE_ENV !== 'production';
  env.COOKIE_SECURE ??= env.NODE_ENV === 'production';
  return env;
}
