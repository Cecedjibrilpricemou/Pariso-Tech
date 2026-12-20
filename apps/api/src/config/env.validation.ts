import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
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

  @Transform(({ value }) => (value === undefined || value === '' ? undefined : Number(value)))
  @IsInt()
  @Min(1)
  @Max(65535)
  PORT = 3001;

  @IsString()
  @Matches(/^postgres(ql)?:\/\//, { message: 'DATABASE_URL doit commencer par postgresql://' })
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
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const env = plainToInstance(EnvironmentVariables, config, { exposeDefaultValues: true });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((e) => `  - ${e.property} : ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('\n');
    throw new Error(`Configuration invalide, vérifiez le fichier .env :\n${details}`);
  }
  env.SWAGGER_ENABLED ??= env.NODE_ENV !== 'production';
  return env;
}
