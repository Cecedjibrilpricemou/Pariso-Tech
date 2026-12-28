import { Module } from '@nestjs/common';
import { ConversationsService } from './conversations.service.js';
import {
  AdminMessagesController,
  PublicConversationsController,
  PublicMessagesController,
} from './messages.controller.js';
import { MessagesService } from './messages.service.js';

@Module({
  controllers: [
    PublicMessagesController,
    PublicConversationsController,
    AdminMessagesController,
  ],
  providers: [MessagesService, ConversationsService],
  exports: [ConversationsService],
})
export class MessagesModule {}
