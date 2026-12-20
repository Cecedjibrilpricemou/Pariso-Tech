import { ArgumentsHost, Catch, HttpStatus, Logger } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { Prisma } from '../../generated/prisma/client.js';

/** Codes d'erreur Prisma traduits en réponses HTTP compréhensibles. */
const PRISMA_ERRORS: Record<string, { status: HttpStatus; message: string }> = {
  P2002: { status: HttpStatus.CONFLICT, message: 'Cette valeur existe déjà.' },
  P2003: {
    status: HttpStatus.CONFLICT,
    message: 'Élément lié introuvable ou encore utilisé.',
  },
  P2025: { status: HttpStatus.NOT_FOUND, message: 'Élément introuvable.' },
};

/**
 * Évite qu'une erreur de base de données connue remonte en 500 :
 * doublon → 409, élément absent → 404. Les autres erreurs suivent le
 * traitement standard de Nest.
 */
@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter extends BaseExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  override catch(
    exception: Prisma.PrismaClientKnownRequestError,
    host: ArgumentsHost,
  ) {
    const known = PRISMA_ERRORS[exception.code];
    if (!known || host.getType() !== 'http') {
      return super.catch(exception, host);
    }

    this.logger.debug(`${exception.code} : ${exception.message}`);
    const response = host.switchToHttp().getResponse();
    response.status(known.status).json({
      statusCode: known.status,
      message: known.message,
      code: exception.code,
    });
  }
}
