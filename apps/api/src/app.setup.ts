import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import type { EnvironmentVariables } from './config/env.validation.js';
import { UPLOADS_URL_PREFIX } from './media/media.constants.js';
import { MediaService } from './media/media.service.js';

export const API_PREFIX = 'api';

/**
 * Réglages communs à l'API réelle et aux tests de bout en bout :
 * préfixe /api, en-têtes de sécurité, CORS, cookies, validation, Swagger.
 */
export function configureApp(app: INestApplication) {
  const config =
    app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  const expressApp = app as NestExpressApplication;

  // Derrière Caddy : l'adresse IP réelle vient de X-Forwarded-For.
  if (config.get('TRUST_PROXY', { infer: true })) {
    expressApp.set('trust proxy', 1);
  }
  expressApp.disable('x-powered-by');

  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({
    origin: config
      .get('CORS_ORIGINS', { infer: true })
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // retire les champs non déclarés dans le DTO
      forbidNonWhitelisted: true, // et refuse la requête s'il y en a
      transform: true, // convertit le corps en instance du DTO
    }),
  );

  // Images publiques : noms uniques, donc mises en cache un an par le navigateur.
  expressApp.useStaticAssets(app.get(MediaService).publicDir, {
    prefix: `${UPLOADS_URL_PREFIX}/`,
    index: false,
    dotfiles: 'deny',
    immutable: true,
    maxAge: '365d',
  });

  app.enableShutdownHooks();

  if (config.get('SWAGGER_ENABLED', { infer: true })) {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('API Pariso Tech')
        .setDescription('API du site public et du back office Pariso Tech.')
        .setVersion('1.0')
        .build(),
    );
    SwaggerModule.setup(`${API_PREFIX}/docs`, app, document, {
      jsonDocumentUrl: `${API_PREFIX}/docs.json`,
    });
  }
}
