import { Global, Module } from '@nestjs/common';
import { MailerService } from './mailer.service.js';
import { NotificationsService } from './notifications.service.js';

@Global()
@Module({
  providers: [MailerService, NotificationsService],
  exports: [MailerService, NotificationsService],
})
export class NotificationsModule {}
