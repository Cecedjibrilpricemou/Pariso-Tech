import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Response } from 'express';
import type { EnvironmentVariables } from '../config/env.validation.js';
import { API_PREFIX } from '../app.setup.js';
import {
  MFA_CHALLENGE_TTL_MS,
  MFA_COOKIE,
  SESSION_COOKIE,
} from './auth.constants.js';

/**
 * Cookies httpOnly (illisibles par le JavaScript), SameSite=Strict
 * (jamais envoyés depuis un autre site) et HTTPS seulement en production.
 */
@Injectable()
export class AuthCookies {
  private readonly secure: boolean;

  constructor(config: ConfigService<EnvironmentVariables, true>) {
    this.secure = config.get('COOKIE_SECURE', { infer: true }) ?? false;
  }

  private base(path: string): CookieOptions {
    return { httpOnly: true, secure: this.secure, sameSite: 'strict', path };
  }

  setSession(res: Response, token: string, expiresAt: Date) {
    res.cookie(SESSION_COOKIE, token, {
      ...this.base(`/${API_PREFIX}`),
      expires: expiresAt,
    });
  }

  clearSession(res: Response) {
    res.clearCookie(SESSION_COOKIE, this.base(`/${API_PREFIX}`));
  }

  setChallenge(res: Response, token: string, maxAgeMs = MFA_CHALLENGE_TTL_MS) {
    res.cookie(MFA_COOKIE, token, {
      ...this.base(`/${API_PREFIX}/auth`),
      maxAge: maxAgeMs,
    });
  }

  clearChallenge(res: Response) {
    res.clearCookie(MFA_COOKIE, this.base(`/${API_PREFIX}/auth`));
  }
}
