import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { AuditService } from '../audit/audit.service.js';
import type { AdminContext } from '../common/collection/admin-context.js';
import type { EnvironmentVariables } from '../config/env.validation.js';
import type { Media, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { LocalizedTextDto } from '../common/dto/localized-text.dto.js';
import {
  ACCEPTED_IMAGE_TYPES,
  brandIconName,
  MAX_DOCUMENT_BYTES,
  PRIVATE_SUBDIR,
  PUBLIC_SUBDIR,
  VARIANT_WIDTHS,
  WEBP_QUALITY,
} from './media.constants.js';

/** Une version compressée d'une image. */
export interface MediaVariant {
  width: number;
  height: number;
  file: string;
}

/**
 * Images du site : chaque envoi est converti en WebP en plusieurs largeurs
 * (480, 960, 1600 px, sans jamais agrandir), orienté correctement et
 * débarrassé de ses métadonnées (position GPS…). L'original n'est pas gardé.
 */
@Injectable()
export class MediaService implements OnModuleInit {
  private readonly logger = new Logger(MediaService.name);
  readonly root: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    config: ConfigService<EnvironmentVariables, true>,
  ) {
    this.root = path.resolve(config.get('UPLOADS_DIR', { infer: true }));
  }

  get publicDir() {
    return path.join(this.root, PUBLIC_SUBDIR);
  }

  async onModuleInit() {
    await mkdir(this.publicDir, { recursive: true });
    await mkdir(path.join(this.root, PRIVATE_SUBDIR), { recursive: true });
  }

  /**
   * Photo de profil : carré de 256 px en WebP, sans métadonnées.
   * Renvoie le nom du fichier, servi avec les images publiques.
   */
  async saveAvatar(file: Express.Multer.File | undefined) {
    if (!file)
      throw new BadRequestException('Aucun fichier reçu (champ « file »).');
    if (
      !ACCEPTED_IMAGE_TYPES.includes(file.mimetype) ||
      file.mimetype === 'image/svg+xml'
    ) {
      throw new BadRequestException('Format refusé : JPEG, PNG, WebP ou AVIF.');
    }
    let data: Buffer;
    try {
      data = await sharp(file.buffer, { limitInputPixels: 50_000_000 })
        .rotate()
        .resize(256, 256, { fit: 'cover' })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer();
    } catch {
      throw new BadRequestException(
        'Fichier illisible : ce n’est pas une image valide.',
      );
    }
    const name = `avatar-${randomUUID()}.webp`;
    await writeFile(path.join(this.publicDir, name), data);
    return name;
  }

  /** Supprime une image publique isolée (ancienne photo de profil). */
  async removePublicFile(name: string) {
    await rm(path.join(this.publicDir, path.basename(name)), {
      force: true,
    }).catch((e: Error) =>
      this.logger.warn(`Fichier ${name} non supprimé : ${e.message}`),
    );
  }

  async upload(file: Express.Multer.File | undefined, ctx: AdminContext) {
    if (!file)
      throw new BadRequestException('Aucun fichier reçu (champ « file »).');
    if (!ACCEPTED_IMAGE_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(
        'Format refusé : JPEG, PNG, WebP, AVIF, GIF ou SVG.',
      );
    }

    const id = randomUUID();
    const variants = await this.writeVariants(id, file);
    const largest = variants[variants.length - 1];

    const media = await this.prisma.media.create({
      data: {
        id,
        fileName: id,
        originalName: file.originalname.slice(0, 255),
        mimeType: 'image/webp',
        sizeBytes: variants.reduce((total, v) => total + v.bytes, 0),
        width: largest.width,
        height: largest.height,
        variants: variants.map(({ width, height, file: name }) => ({
          width,
          height,
          file: name,
        })),
      },
    });
    await this.log('create', media.id, ctx, {
      originalName: media.originalName,
    });
    return media;
  }

  list(params: { take: number; skip: number }) {
    return this.prisma.media.findMany({
      where: { isPrivate: false },
      orderBy: { createdAt: 'desc' },
      take: params.take,
      skip: params.skip,
    });
  }

  async updateAlt(id: string, alt: LocalizedTextDto, ctx: AdminContext) {
    const media = await this.prisma.media.update({
      where: { id },
      data: { alt: { ...alt } as Prisma.InputJsonObject },
    });
    await this.log('update', id, ctx);
    return media;
  }

  /**
   * Icône PNG carrée (256 px) tirée d'une image : onglet du navigateur et
   * e-mails, où le WebP n'est pas toujours affiché. Créée une seule fois.
   */
  async brandIcon(media: Pick<Media, 'id' | 'variants'>) {
    const name = brandIconName(media.id);
    const target = path.join(this.publicDir, name);
    const exists = await access(target).then(
      () => true,
      () => false,
    );
    if (exists) return name;
    const largest = variantsOf(media).at(-1);
    if (!largest) throw new BadRequestException('Image introuvable dans la médiathèque.');
    await sharp(path.join(this.publicDir, largest.file))
      .resize(256, 256, { fit: 'contain', background: '#ffffff' })
      .flatten({ background: '#ffffff' })
      .png()
      .toFile(target);
    return name;
  }

  /** Supprime l'image ; les contenus qui l'utilisaient n'ont plus d'image. */
  async remove(id: string, ctx: AdminContext) {
    const media = await this.prisma.media.findUnique({ where: { id } });
    if (!media) throw new NotFoundException('Image introuvable.');
    await this.prisma.media.delete({ where: { id } });
    const files = [...variantsOf(media).map((v) => v.file), brandIconName(id)];
    await Promise.all(
      files.map((file) =>
        rm(path.join(this.publicDir, file), { force: true }).catch(
          (error: Error) =>
            this.logger.warn(
              `Fichier non supprimé : ${file} (${error.message})`,
            ),
        ),
      ),
    );
    await this.log('delete', id, ctx);
  }

  /**
   * CV d'une candidature : PDF uniquement (vérifié sur son contenu),
   * rangé dans le dossier privé, jamais servi publiquement.
   */
  async savePrivatePdf(file: Express.Multer.File) {
    if (file.size > MAX_DOCUMENT_BYTES) {
      throw new BadRequestException('Le CV ne doit pas dépasser 5 Mo.');
    }
    if (!file.buffer.subarray(0, 5).equals(Buffer.from('%PDF-'))) {
      throw new BadRequestException('Le CV doit être un fichier PDF.');
    }
    const id = randomUUID();
    const fileName = `${id}.pdf`;
    await writeFile(this.privatePath(fileName), file.buffer);
    return this.prisma.media.create({
      data: {
        id,
        fileName,
        originalName: file.originalname.slice(0, 255),
        mimeType: 'application/pdf',
        sizeBytes: file.size,
        isPrivate: true,
      },
    });
  }

  /** Chemin d'un fichier privé, sans possibilité de sortir du dossier. */
  privatePath(fileName: string) {
    return path.join(this.root, PRIVATE_SUBDIR, path.basename(fileName));
  }

  private async writeVariants(id: string, file: Express.Multer.File) {
    const isSvg = file.mimetype === 'image/svg+xml';
    const animated =
      file.mimetype === 'image/gif' || file.mimetype === 'image/webp';
    // Les SVG sont convertis en image : aucun script ne peut y rester.
    const input = () =>
      sharp(file.buffer, {
        animated,
        density: isSvg ? 300 : undefined,
        limitInputPixels: 50_000_000,
      }).rotate();

    let width: number;
    try {
      const meta = await input().metadata();
      width = meta.autoOrient?.width ?? meta.width ?? 0;
      if (!width) throw new Error('largeur inconnue');
    } catch {
      throw new BadRequestException(
        'Fichier illisible : ce n’est pas une image valide.',
      );
    }

    // Largeurs plus petites que l'original, plus l'original (plafonné à 1600 px).
    const maxWidth = Math.min(width, VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1]);
    const widths = [...VARIANT_WIDTHS.filter((w) => w < maxWidth), maxWidth];

    const written: (MediaVariant & { bytes: number })[] = [];
    for (const target of widths) {
      const { data, info } = await input()
        .resize({ width: target, withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY })
        .toBuffer({ resolveWithObject: true });
      const name = `${id}-${target}.webp`;
      await writeFile(path.join(this.publicDir, name), data);
      written.push({
        width: info.width,
        height: info.pageHeight ?? info.height,
        file: name,
        bytes: info.size,
      });
    }
    return written;
  }

  private log(
    action: string,
    entityId: string,
    ctx: AdminContext,
    details?: Prisma.InputJsonValue,
  ) {
    return this.audit.log({
      action: `media.${action}`,
      entity: 'media',
      entityId,
      adminId: ctx.adminId,
      ipAddress: ctx.ipAddress,
      details,
    });
  }
}

/** Versions enregistrées d'une image, de la plus petite à la plus grande. */
export function variantsOf(media: Pick<Media, 'variants'>): MediaVariant[] {
  return Array.isArray(media.variants)
    ? (media.variants as unknown as MediaVariant[])
    : [];
}
