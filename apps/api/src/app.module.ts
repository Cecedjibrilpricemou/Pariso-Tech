import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AdminModule } from './admin/admin.module.js';
import { AnalyticsModule } from './analytics/analytics.js';
import { AppointmentsModule } from './appointments/appointments.js';
import { AuditModule } from './audit/audit.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SessionGuard } from './auth/session.guard.js';
import { CareersModule } from './careers/careers.js';
import { AntiSpamModule } from './common/anti-spam/anti-spam.module.js';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter.js';
import {
  type EnvironmentVariables,
  validateEnv,
} from './config/env.validation.js';
import { ContentModule } from './content/content.module.js';
import { HealthController } from './health/health.controller.js';
import { MediaModule } from './media/media.module.js';
import { MessagesModule } from './messages/messages.module.js';
import { NotificationsModule } from './notifications/notifications.module.js';
import { PartnersModule } from './partners/partners.js';
import { PostsModule } from './posts/posts.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProductsModule } from './products/products.js';
import { ProjectsModule } from './projects/projects.js';
import { RequestsModule } from './requests/requests.module.js';
import { ReviewsModule } from './reviews/reviews.js';
import { SiteModule } from './site/site.controller.js';
import { TestimonialsModule } from './testimonials/testimonials.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      // Variables fournies par --env-file en local et par Docker en production.
      ignoreEnvFile: true,
      validate: validateEnv,
    }),
    // Limite globale par minute et par adresse IP (THROTTLE_LIMIT, 120 par défaut).
    // La connexion et les formulaires publics ont leurs propres limites.
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        throttlers: [
          {
            name: 'default',
            ttl: 60_000,
            limit: config.get('THROTTLE_LIMIT', { infer: true }),
          },
        ],
      }),
    }),
    PrismaModule,
    AuditModule,
    AntiSpamModule,
    NotificationsModule,
    AuthModule,
    AdminModule,
    MediaModule,
    ContentModule,
    ProductsModule,
    ProjectsModule,
    PartnersModule,
    TestimonialsModule,
    ReviewsModule,
    MessagesModule,
    PostsModule,
    CareersModule,
    SiteModule,
    RequestsModule,
    AppointmentsModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
  providers: [
    // Ordre des gardes : limite de requêtes, puis session admin.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: SessionGuard },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
