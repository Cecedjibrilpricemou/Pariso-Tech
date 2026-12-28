import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuditService } from '../audit/audit.service.js';
import { SECURITY_SETTING } from '../auth/auth.constants.js';
import type { AdminContext } from '../common/collection/admin-context.js';
import type { Prisma } from '../generated/prisma/client.js';
import { MediaService } from '../media/media.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateHomeSectionDto } from './dto/home-section.dto.js';
import {
  IMAGE_SETTINGS,
  type ImageSettingKey,
  isImageSetting,
  SETTINGS_DTOS,
  type SettingKey,
} from './dto/settings.dto.js';

const toJson = (value: object) =>
  JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;

/** Blocs de l'accueil (ordre, affichage, titres) et réglages généraux. */
@Injectable()
export class HomeSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly media: MediaService,
  ) {}

  listSections() {
    return this.prisma.homeSection.findMany({ orderBy: { position: 'asc' } });
  }

  async updateSection(
    key: string,
    dto: UpdateHomeSectionDto,
    ctx: AdminContext,
  ) {
    const section = await this.prisma.homeSection.update({
      where: { key },
      data: {
        isVisible: dto.isVisible,
        title: dto.title && toJson(dto.title),
        subtitle: dto.subtitle && toJson(dto.subtitle),
      },
    });
    await this.log('home_section.update', key, ctx, toJson(dto));
    return section;
  }

  async reorderSections(keys: string[], ctx: AdminContext) {
    const existing = await this.prisma.homeSection.findMany({
      select: { key: true },
    });
    const known = new Set(existing.map((s) => s.key));
    if (keys.length !== known.size || !keys.every((k) => known.has(k))) {
      throw new BadRequestException(
        'La liste doit contenir tous les blocs, une seule fois.',
      );
    }
    await this.prisma.$transaction(
      keys.map((key, position) =>
        this.prisma.homeSection.update({ where: { key }, data: { position } }),
      ),
    );
    await this.log('home_section.reorder', undefined, ctx, { keys });
  }

  async getSettings() {
    // Le réglage de l'onglet Sécurité reste réservé au propriétaire.
    const rows = await this.prisma.setting.findMany({
      where: { key: { not: SECURITY_SETTING } },
    });
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
  }

  /** Vérifie le réglage selon son format, puis l'enregistre. */
  async updateSetting(key: string, body: unknown, ctx: AdminContext) {
    if (!(key in SETTINGS_DTOS))
      throw new NotFoundException(`Réglage inconnu : ${key}.`);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
      throw new BadRequestException('Le réglage doit être un objet JSON.');
    }
    const type: new () => object = SETTINGS_DTOS[key as SettingKey];
    const dto = plainToInstance(type, body);
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    if (errors.length > 0) {
      throw new BadRequestException(
        errors.flatMap((e) => flattenErrors(e.property, e)).filter(Boolean),
      );
    }
    if (isImageSetting(key)) await this.checkImages(dto);
    if (key === 'brand')
      await this.prepareBrandIcon(dto as { logo?: string | null });
    const value = toJson(dto);
    const setting = await this.prisma.setting.upsert({
      where: { key },
      update: { value },
      create: { key, value },
    });
    await this.log('setting.update', key, ctx);
    return setting.value;
  }

  /**
   * Photos choisies pour un réglage (accueil ou pages), avec leurs fichiers,
   * pour le back office. null : photo par défaut du site.
   */
  async chosenImages(key: ImageSettingKey) {
    const row = await this.prisma.setting.findUnique({ where: { key } });
    const value = (row?.value ?? {}) as Record<string, unknown>;
    const ids = IMAGE_SETTINGS[key]
      .map((slot) => value[slot])
      .filter((id): id is string => typeof id === 'string');
    const found = ids.length
      ? await this.prisma.media.findMany({
          where: { id: { in: ids }, isPrivate: false },
        })
      : [];
    return Object.fromEntries(
      IMAGE_SETTINGS[key].map((slot) => [
        slot,
        found.find((m) => m.id === value[slot]) ?? null,
      ]),
    );
  }

  /** Le logo choisi reçoit son icône PNG avant d'être affiché. */
  private async prepareBrandIcon({ logo }: { logo?: string | null }) {
    if (!logo) return;
    const media = await this.prisma.media.findUniqueOrThrow({
      where: { id: logo },
      select: { id: true, variants: true },
    });
    await this.media.brandIcon(media);
  }

  /** Une photo choisie doit exister et être publique (jamais un CV). */
  private async checkImages(dto: object) {
    const ids = Object.values(dto).filter(
      (v): v is string => typeof v === 'string',
    );
    if (ids.length === 0) return;
    const count = await this.prisma.media.count({
      where: { id: { in: ids }, isPrivate: false },
    });
    if (count !== new Set(ids).size) {
      throw new BadRequestException('Image introuvable dans la médiathèque.');
    }
  }

  private log(
    action: string,
    entityId: string | undefined,
    ctx: AdminContext,
    details?: Prisma.InputJsonValue,
  ) {
    return this.audit.log({
      action,
      entity: action.split('.')[0],
      entityId,
      details,
      ...ctx,
    });
  }
}

type ValidationErrorLike = {
  constraints?: Record<string, string>;
  children?: ValidationErrorLike[];
  property: string;
};

function flattenErrors(path: string, error: ValidationErrorLike): string[] {
  const own = Object.values(error.constraints ?? {}).map(
    (message) => `${path} : ${message}`,
  );
  const nested = (error.children ?? []).flatMap((child) =>
    flattenErrors(`${path}.${child.property}`, child),
  );
  return [...own, ...nested];
}
