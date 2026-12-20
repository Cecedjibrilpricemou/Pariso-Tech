import { Global, Module } from '@nestjs/common';
import { AntiSpamGuard } from './anti-spam.guard.js';
import { TurnstileService } from './turnstile.service.js';

@Global()
@Module({
  providers: [TurnstileService, AntiSpamGuard],
  exports: [TurnstileService, AntiSpamGuard],
})
export class AntiSpamModule {}
