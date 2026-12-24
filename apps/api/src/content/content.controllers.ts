import { Controller } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminCollectionController } from '../common/collection/admin-collection.controller.js';
import {
  CompanyValuesService,
  FaqsService,
  KeyFiguresService,
  ServicesService,
} from './content.services.js';
import {
  CreateCompanyValueDto,
  UpdateCompanyValueDto,
} from './dto/company-value.dto.js';
import { CreateFaqDto, UpdateFaqDto } from './dto/faq.dto.js';
import {
  CreateKeyFigureDto,
  UpdateKeyFigureDto,
} from './dto/key-figure.dto.js';
import { CreateServiceDto, UpdateServiceDto } from './dto/service.dto.js';
import { RequirePermission } from '../auth/permissions.js';

@ApiTags('Contenu : chiffres clés')
@RequirePermission('content')
@Controller('admin/key-figures')
export class KeyFiguresController extends AdminCollectionController({
  create: CreateKeyFigureDto,
  update: UpdateKeyFigureDto,
}) {
  constructor(service: KeyFiguresService) {
    super(service);
  }
}

@ApiTags('Contenu : services')
@RequirePermission('content')
@Controller('admin/services')
export class ServicesController extends AdminCollectionController({
  create: CreateServiceDto,
  update: UpdateServiceDto,
}) {
  constructor(service: ServicesService) {
    super(service);
  }
}

@ApiTags('Contenu : valeurs')
@RequirePermission('content')
@Controller('admin/values')
export class CompanyValuesController extends AdminCollectionController({
  create: CreateCompanyValueDto,
  update: UpdateCompanyValueDto,
}) {
  constructor(service: CompanyValuesService) {
    super(service);
  }
}

@ApiTags('Contenu : FAQ')
@RequirePermission('content')
@Controller('admin/faqs')
export class FaqsController extends AdminCollectionController({
  create: CreateFaqDto,
  update: UpdateFaqDto,
}) {
  constructor(service: FaqsService) {
    super(service);
  }
}
