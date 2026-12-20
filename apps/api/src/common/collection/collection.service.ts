import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AuditService } from '../../audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import type { AdminContext } from './admin-context.js';

/** Sous-ensemble commun des accès Prisma (prisma.service, prisma.faq…). */
export interface CollectionDelegate {
  findMany(args?: any): Promise<any[]>;
  findUnique(args: any): Promise<any>;
  create(args: any): Promise<any>;
  update(args: any): any;
  delete(args: any): Promise<any>;
  aggregate(args: any): Promise<any>;
}

/**
 * Base des contenus gérés depuis le back office : liste, fiche, création,
 * modification (dont isVisible pour masquer), suppression et ordre
 * d'affichage. Chaque modification est inscrite au journal d'audit.
 */
@Injectable()
export abstract class CollectionService<
  TCreate extends object,
  TUpdate extends object,
> {
  /** Nom utilisé dans le journal : « service », « product »… */
  protected abstract readonly entity: string;
  protected abstract get delegate(): CollectionDelegate;
  /** Relations renvoyées avec chaque élément (logo, images…). */
  protected readonly include: object | undefined = undefined;
  /** false pour les contenus triés par date (actualités, offres). */
  protected readonly ordered: boolean = true;
  protected get orderBy(): object {
    return this.ordered ? { position: 'asc' } : { createdAt: 'desc' };
  }

  constructor(
    protected readonly prisma: PrismaService,
    protected readonly audit: AuditService,
  ) {}

  /** Données Prisma à partir du formulaire. Par défaut, telles quelles. */
  protected toCreateData(dto: TCreate): object | Promise<object> {
    return { ...dto };
  }

  protected toUpdateData(dto: TUpdate, _id: string): object | Promise<object> {
    return { ...dto };
  }

  list() {
    return this.delegate.findMany({
      orderBy: this.orderBy,
      include: this.include,
    });
  }

  async findOne(id: string) {
    const item = await this.delegate.findUnique({
      where: { id },
      include: this.include,
    });
    if (!item) throw new NotFoundException('Élément introuvable.');
    return item;
  }

  async create(dto: TCreate, ctx: AdminContext) {
    const data: Record<string, unknown> = { ...(await this.toCreateData(dto)) };
    if (this.ordered) {
      // Un nouvel élément s'affiche en dernier.
      const { _max } = await this.delegate.aggregate({
        _max: { position: true },
      });
      data.position = (_max.position ?? -1) + 1;
    }
    const item = await this.delegate.create({ data, include: this.include });
    await this.log('create', item.id, ctx);
    return item;
  }

  async update(id: string, dto: TUpdate, ctx: AdminContext) {
    const item = await this.delegate.update({
      where: { id },
      data: await this.toUpdateData(dto, id),
      include: this.include,
    });
    await this.log('update', id, ctx, dto);
    return item;
  }

  async remove(id: string, ctx: AdminContext) {
    await this.delegate.delete({ where: { id } });
    await this.log('delete', id, ctx);
  }

  /** Nouvel ordre : la liste doit contenir chaque élément exactement une fois. */
  async reorder(ids: string[], ctx: AdminContext) {
    if (!this.ordered)
      throw new BadRequestException("Ces contenus n'ont pas d'ordre manuel.");
    const existing: { id: string }[] = await this.delegate.findMany({
      select: { id: true },
    });
    const known = new Set(existing.map((e) => e.id));
    if (ids.length !== known.size || !ids.every((id) => known.has(id))) {
      throw new BadRequestException(
        'La liste doit contenir tous les éléments, une seule fois.',
      );
    }
    await this.prisma.$transaction(
      ids.map((id, position) =>
        this.delegate.update({ where: { id }, data: { position } }),
      ),
    );
    await this.log('reorder', undefined, ctx);
  }

  protected log(
    action: string,
    entityId: string | undefined,
    ctx: AdminContext,
    details?: object,
  ) {
    return this.audit.log({
      action: `${this.entity}.${action}`,
      entity: this.entity,
      entityId,
      adminId: ctx.adminId,
      ipAddress: ctx.ipAddress,
      details: details && (JSON.parse(JSON.stringify(details)) as object),
    });
  }
}
