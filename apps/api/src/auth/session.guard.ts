import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AdminRequest } from '../common/decorators/current-admin.decorator.js';
import { IS_PUBLIC_KEY } from '../common/decorators/public.decorator.js';
import { SESSION_COOKIE } from './auth.constants.js';
import {
  can,
  NO_ACCESS,
  OWNER_ONLY_KEY,
  PERMISSIONS_KEY,
  type Permission,
} from './permissions.js';
import { SessionsService } from './sessions.service.js';

/**
 * Garde globale : toute route exige une session admin valide,
 * sauf celles marquées @Public(). Puis les droits : @RequirePermission()
 * et @OwnerOnly() sur la route ou sur son contrôleur.
 */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AdminRequest>();
    const token: unknown = req.cookies?.[SESSION_COOKIE];
    const session =
      typeof token === 'string' ? await this.sessions.validate(token) : null;
    if (!session) {
      throw new UnauthorizedException('Session absente ou expirée.');
    }

    req.admin = {
      id: session.admin.id,
      email: session.admin.email,
      sessionId: session.id,
      role: session.admin.role,
      permissions: session.admin.permissions,
    };

    // Droits lus à chaque requête : un droit retiré compte tout de suite.
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(OWNER_ONLY_KEY, targets)) {
      if (req.admin.role !== 'OWNER') throw new ForbiddenException(NO_ACCESS);
    }
    const needed = this.reflector.getAllAndOverride<Permission[] | undefined>(
      PERMISSIONS_KEY,
      targets,
    );
    if (needed?.length && !can(req.admin, ...needed)) {
      throw new ForbiddenException(NO_ACCESS);
    }
    return true;
  }
}
