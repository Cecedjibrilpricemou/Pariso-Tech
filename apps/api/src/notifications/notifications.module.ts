import { Global, Module } from '@nestjs/common';
import { ConversationMailsService } from './conversation-mails.service.js';
import { DemoRemindersService } from './demo-reminders.service.js';
import { MailerService } from './mailer.service.js';
import { NotificationsService } from './notifications.service.js';

@Global()
@Module({
  providers: [
    MailerService,
    NotificationsService,
    DemoRemindersService,
    ConversationMailsService,
  ],
  exports: [MailerService, NotificationsService, ConversationMailsService],
})
export class NotificationsModule {}
