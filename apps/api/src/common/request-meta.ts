import type { Request } from 'express';

/** Adresse IP et navigateur du visiteur, pour les sessions et le journal. */
export function requestMeta(req: Request) {
  return {
    ipAddress: req.ip ?? null,
    userAgent: req.get('user-agent')?.slice(0, 500) ?? null,
  };
}
