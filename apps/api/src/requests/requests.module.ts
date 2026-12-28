import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import { MessagesModule } from '../messages/messages.module.js';
import {
  AdminRequestsController,
  PublicRequestsController,
} from './requests.controller.js';
import { RequestsService } from './requests.service.js';

@Module({
  imports: [MediaModule, MessagesModule],
  controllers: [PublicRequestsController, AdminRequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
