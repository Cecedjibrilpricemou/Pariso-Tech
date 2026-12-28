import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { OwnerOnly, RequirePermission } from '../auth/permissions.js';
import { AntiSpam } from '../common/anti-spam/anti-spam.guard.js';
import { isBot } from '../common/anti-spam/honeypot.js';
import { adminContext } from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { ConversationsService } from './conversations.service.js';
import {
  MessagesQueryDto,
  SubmitMessageDto,
  TeamReplyDto,
  UpdateMessageStatusDto,
  VisitorReplyDto,
} from './messages.dto.js';
import { MessagesService } from './messages.service.js';

@ApiTags('Messages (site public)')
@Controller('public/messages')
export class PublicMessagesController {
  constructor(private readonly messages: MessagesService) {}

  /** Message « Écrivez-nous ». 5 messages par heure et par IP. */
  @Public()
  @AntiSpam()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post()
  submit(@Body() dto: SubmitMessageDto) {
    return this.messages.submit(dto);
  }
}

@ApiTags('Conversations (lien de réponse)')
@Controller('public/conversations')
export class PublicConversationsController {
  constructor(private readonly conversations: ConversationsService) {}

  /** Échange lié au lien reçu par e-mail (30 jours). */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Get(':token')
  view(@Param('token') token: string) {
    return this.conversations.publicView(token);
  }

  /** Réponse de l'internaute. 10 par heure et par IP. */
  @Public()
  @AntiSpam()
  @Throttle({ default: { limit: 10, ttl: 3_600_000 } })
  @Post(':token/replies')
  async reply(@Param('token') token: string, @Body() dto: VisitorReplyDto) {
    if (isBot(dto)) return { status: 'received' as const };
    return this.conversations.visitorReply(token, dto.content);
  }
}

@ApiTags('Messages (back office)')
@RequirePermission('messages')
@Controller('admin/messages')
export class AdminMessagesController {
  constructor(
    private readonly messages: MessagesService,
    private readonly conversations: ConversationsService,
  ) {}

  /** Liste filtrable ; sans statut, les archivés sont cachés. */
  @Get()
  list(@Query() query: MessagesQueryDto) {
    return this.messages.list(query);
  }

  /** Nombre de messages à lire, pour le menu. */
  @Get('unread')
  unread() {
    return this.messages.unread();
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.messages.detail(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMessageStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.messages.updateStatus(id, dto.status, adminContext(admin, req));
  }

  /** Répond par e-mail (avec un lien de réponse de 30 jours). */
  @Post(':id/replies')
  reply(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TeamReplyDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.conversations.teamReply(
      'message',
      id,
      dto.content,
      adminContext(admin, req),
    );
  }

  /** Suppression définitive : réservée au propriétaire. */
  @OwnerOnly()
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.messages.remove(id, adminContext(admin, req));
  }
}
