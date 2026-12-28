import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { AuthController } from './auth.controller.js';
import { AuthCookies } from './auth.cookies.js';
import { AuthService } from './auth.service.js';
import { EmailCodeService } from './email-code.service.js';
import { PasswordResetController } from './password-reset.controller.js';
import { PasswordResetService } from './password-reset.service.js';
import { SessionsService } from './sessions.service.js';
import { TotpService } from './totp.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<EnvironmentVariables, true>) => ({
        secret: config.get('JWT_SECRET', { infer: true }),
        signOptions: {
          issuer: 'pariso-tech-api',
          audience: 'pariso-tech-admin-mfa',
        },
        verifyOptions: {
          issuer: 'pariso-tech-api',
          audience: 'pariso-tech-admin-mfa',
        },
      }),
    }),
  ],
  controllers: [AuthController, PasswordResetController],
  providers: [
    AuthService,
    SessionsService,
    TotpService,
    AuthCookies,
    EmailCodeService,
    PasswordResetService,
  ],
  exports: [AuthService, SessionsService],
})
export class AuthModule {}
