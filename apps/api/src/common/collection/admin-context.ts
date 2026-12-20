import type { Request } from 'express';
import type { AuthenticatedAdmin } from '../decorators/current-admin.decorator.js';

/** Auteur d'une modification, pour le journal d'audit. */
export interface AdminContext {
  adminId: string;
  ipAddress: string | null;
}

export const adminContext = (
  admin: AuthenticatedAdmin,
  req: Request,
): AdminContext => ({
  adminId: admin.id,
  ipAddress: req.ip ?? null,
});
