import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { MediaModule } from '../media/media.module.js';
import { AccountsController, InvitationController, SecurityController } from './accounts.controller.js';
import { AccountsService } from './accounts.service.js';
import { AdminController, EmailConfirmController } from './admin.controller.js';
import { AdminService } from './admin.service.js';

@Module({
  imports: [AuthModule, MediaModule],
  controllers: [AdminController, EmailConfirmController, AccountsController, SecurityController, InvitationController],
  providers: [AdminService, AccountsService],
})
export class AdminModule {}
