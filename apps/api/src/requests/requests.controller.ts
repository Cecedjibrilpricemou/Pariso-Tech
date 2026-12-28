import {
  BadRequestException,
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
  Res,
  UploadedFile,
  UseInterceptors,
  ValidationPipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { AntiSpam } from '../common/anti-spam/anti-spam.guard.js';
import { adminContext } from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { MAX_DOCUMENT_BYTES } from '../media/media.constants.js';
import {
  CreateNoteDto,
  RequestsQueryDto,
  UpdateAppointmentDto,
  UpdateRequestStatusDto,
} from './dto/admin-request.dto.js';
import { SubmitRequestDto } from './dto/submit-request.dto.js';
import { ConversationsService } from '../messages/conversations.service.js';
import { TeamReplyDto } from '../messages/messages.dto.js';
import { RequestsService } from './requests.service.js';
import { RequirePermission } from '../auth/permissions.js';

const validateSubmission = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  expectedType: SubmitRequestDto,
});

@ApiTags('Demandes (site public)')
@Controller('public/requests')
export class PublicRequestsController {
  constructor(private readonly requests: RequestsService) {}

  /**
   * Envoie une demande. JSON, ou multipart/form-data pour une candidature
   * avec CV : champ « payload » (le JSON de la demande) et champ « cv » (PDF).
   * 5 demandes par heure et par IP.
   */
  @Public()
  @AntiSpam()
  @Throttle({ default: { limit: 5, ttl: 3_600_000 } })
  @Post()
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody({ type: SubmitRequestDto })
  @ApiCreatedResponse({
    description: '{ reference, status: "received", appointment }',
  })
  @UseInterceptors(
    FileInterceptor('cv', {
      limits: { fileSize: MAX_DOCUMENT_BYTES, files: 1 },
    }),
  )
  async submit(
    @Body() body: Record<string, unknown>,
    @UploadedFile() cv: Express.Multer.File | undefined,
  ) {
    const raw =
      typeof body.payload === 'string' ? parsePayload(body.payload) : body;
    const dto = (await validateSubmission.transform(raw, {
      type: 'body',
      metatype: SubmitRequestDto,
    })) as SubmitRequestDto;
    return this.requests.submit(dto, cv);
  }
}

function parsePayload(payload: string): unknown {
  try {
    return JSON.parse(payload);
  } catch {
    throw new BadRequestException('payload : JSON invalide.');
  }
}

@ApiTags('Demandes (back office)')
@RequirePermission('requests')
@Controller('admin/requests')
export class AdminRequestsController {
  constructor(
    private readonly requests: RequestsService,
    private readonly conversations: ConversationsService,
  ) {}

  /** Liste filtrable par statut, type et recherche. */
  @Get()
  list(@Query() query: RequestsQueryDto) {
    return this.requests.list(query);
  }

  @Get(':id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.requests.detail(id);
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRequestStatusDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.requests.updateStatus(id, dto.status, adminContext(admin, req));
  }

  @Post(':id/notes')
  addNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateNoteDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.requests.addNote(id, dto.content, adminContext(admin, req));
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
      'request',
      id,
      dto.content,
      adminContext(admin, req),
    );
  }

  @Delete(':id/notes/:noteId')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteNote(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('noteId', ParseUUIDPipe) noteId: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.requests.deleteNote(id, noteId, adminContext(admin, req));
  }

  /** Démo faite (DONE) ou annulée (CANCELLED, le créneau redevient libre). */
  @Patch(':id/appointment')
  @HttpCode(HttpStatus.NO_CONTENT)
  async updateAppointment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAppointmentDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.requests.updateAppointment(
      id,
      dto.status,
      adminContext(admin, req),
    );
  }

  /** Télécharge le CV joint à une candidature. */
  @Get(':id/attachment')
  async attachment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const file = await this.requests.attachment(id, adminContext(admin, req));
    res.setHeader('Cache-Control', 'private, no-store');
    res.download(file.path, file.name);
  }
}
