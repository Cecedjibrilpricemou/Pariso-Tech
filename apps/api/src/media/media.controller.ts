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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { PaginationQueryDto } from '../admin/dto/pagination-query.dto.js';
import { adminContext } from '../common/collection/admin-context.js';
import {
  type AuthenticatedAdmin,
  CurrentAdmin,
} from '../common/decorators/current-admin.decorator.js';
import { MediaAltDto } from './dto/media-alt.dto.js';
import { MAX_UPLOAD_BYTES } from './media.constants.js';
import { MediaService } from './media.service.js';
import { RequirePermission } from '../auth/permissions.js';

@ApiTags('Médias')
@RequirePermission('media', 'home', 'content', 'posts', 'jobs', 'settings')
@Controller('admin/media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  /** Envoie une image (10 Mo maximum), convertie en WebP en plusieurs tailles. */
  @Post()
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: { file: { type: 'string', format: 'binary' } },
      required: ['file'],
    },
  })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File | undefined,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.media.upload(file, adminContext(admin, req));
  }

  @Get()
  list(@Query() query: PaginationQueryDto) {
    return this.media.list({
      take: query.limit,
      skip: (query.page - 1) * query.limit,
    });
  }

  /** Décrire et supprimer : droit Images seulement (les autres choisissent et envoient). */
  @RequirePermission('media')
  @Patch(':id')
  updateAlt(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: MediaAltDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    return this.media.updateAlt(id, dto.alt, adminContext(admin, req));
  }

  @RequirePermission('media')
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Req() req: Request,
  ) {
    await this.media.remove(id, adminContext(admin, req));
  }
}
