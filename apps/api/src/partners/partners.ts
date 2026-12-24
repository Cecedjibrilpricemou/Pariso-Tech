import { Controller, Injectable, Module } from '@nestjs/common';
import { ApiTags, PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import { CollectionService } from '../common/collection/collection.service.js';
import { MEDIA_SELECT } from '../common/collection/media-include.js';
import {
  HttpsUrlField,
  MediaIdField,
  VisibleField,
} from '../common/dto/fields.js';
import { RequirePermission } from '../auth/permissions.js';

export class CreatePartnerDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  name: string;

  @MediaIdField()
  logoId?: string | null;

  @HttpsUrlField()
  websiteUrl?: string | null;

  @VisibleField()
  isVisible?: boolean;
}

export class UpdatePartnerDto extends PartialType(CreatePartnerDto) {}

@Injectable()
export class PartnersService extends CollectionService<
  CreatePartnerDto,
  UpdatePartnerDto
> {
  protected readonly entity = 'partner';
  protected override readonly include = { logo: MEDIA_SELECT };
  protected get delegate() {
    return this.prisma.partner;
  }
}

@ApiTags('Contenu : partenaires')
@RequirePermission('content')
@Controller('admin/partners')
export class PartnersController extends AdminCollectionController({
  create: CreatePartnerDto,
  update: UpdatePartnerDto,
}) {
  constructor(service: PartnersService) {
    super(service);
  }
}

@Module({ controllers: [PartnersController], providers: [PartnersService] })
export class PartnersModule {}
