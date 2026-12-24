import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

/** Administrateur connecté, ajouté à la requête par SessionGuard. */
export interface AuthenticatedAdmin {
  id: string;
  email: string;
  sessionId: string;
  /** OWNER : tous les droits ; MEMBER : seulement ceux de `permissions`. */
  role: 'OWNER' | 'MEMBER';
  permissions: string[];
}

export type AdminRequest = Request & { admin?: AuthenticatedAdmin };

export const CurrentAdmin = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedAdmin | undefined =>
    ctx.switchToHttp().getRequest<AdminRequest>().admin,
);
