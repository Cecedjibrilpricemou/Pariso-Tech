import { Injectable } from '@nestjs/common';
import { CollectionService } from '../common/collection/collection.service.js';
import { slugFrom } from '../common/collection/slugged.js';
import type {
  CreateCompanyValueDto,
  UpdateCompanyValueDto,
} from './dto/company-value.dto.js';
import type { CreateFaqDto, UpdateFaqDto } from './dto/faq.dto.js';
import type {
  CreateKeyFigureDto,
  UpdateKeyFigureDto,
} from './dto/key-figure.dto.js';
import type { CreateServiceDto, UpdateServiceDto } from './dto/service.dto.js';

@Injectable()
export class KeyFiguresService extends CollectionService<
  CreateKeyFigureDto,
  UpdateKeyFigureDto
> {
  protected readonly entity = 'key_figure';
  protected get delegate() {
    return this.prisma.keyFigure;
  }
}

@Injectable()
export class ServicesService extends CollectionService<
  CreateServiceDto,
  UpdateServiceDto
> {
  protected readonly entity = 'service';
  protected get delegate() {
    return this.prisma.service;
  }

  protected override toCreateData(dto: CreateServiceDto) {
    return { ...dto, slug: slugFrom(dto.slug, dto.title.fr) };
  }
}

@Injectable()
export class CompanyValuesService extends CollectionService<
  CreateCompanyValueDto,
  UpdateCompanyValueDto
> {
  protected readonly entity = 'company_value';
  protected get delegate() {
    return this.prisma.companyValue;
  }
}

@Injectable()
export class FaqsService extends CollectionService<CreateFaqDto, UpdateFaqDto> {
  protected readonly entity = 'faq';
  protected get delegate() {
    return this.prisma.faq;
  }
}
