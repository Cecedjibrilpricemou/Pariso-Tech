import { Module } from '@nestjs/common';
import { MediaModule } from '../media/media.module.js';
import {
  AdminRequestsController,
  PublicRequestsController,
} from './requests.controller.js';
import { RequestsService } from './requests.service.js';

@Module({
  imports: [MediaModule],
  controllers: [PublicRequestsController, AdminRequestsController],
  providers: [RequestsService],
})
export class RequestsModule {}
